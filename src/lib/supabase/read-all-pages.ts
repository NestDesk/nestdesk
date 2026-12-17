type PageReader<T> = (from: number, to: number) => PromiseLike<{
  data: T[] | null;
  error: { message: string } | null;
}>;

// Use a stable, unique ordering on the supplied query.
export async function* readPages<T>(read: PageReader<T>) {
  const batchSize = 500;
  for (let from = 0; ; from += batchSize) {
    const { data, error } = await read(from, from + batchSize - 1);
    if (error) throw new Error(error.message);
    if (!data?.length) return;
    yield data;
    if (data.length < batchSize) return;
  }
}

export async function readAllPages<T>(read: PageReader<T>) {
  const rows: T[] = [];
  for await (const page of readPages(read)) {
    rows.push(...page);
  }
  return rows;
}

export async function readCountedPage<T>(
  read: (from: number, to: number) => PromiseLike<{
    data: T[] | null;
    count: number | null;
    error: { code?: string; message: string } | null;
  }>,
  offset: number,
  limit: number,
) {
  const result = await read(offset, offset + limit - 1);
  if (!result.error) return { rows: result.data ?? [], total: result.count ?? 0 };
  if (result.error.code !== "PGRST103" || offset === 0) throw new Error(result.error.message);

  // An edit or delete can remove the last page while it is being viewed.
  const first = await read(0, 0);
  if (first.error) throw new Error(first.error.message);
  return { rows: [], total: first.count ?? 0 };
}
