type PostOffice = { District?: string; Name?: string; State?: string };

// Reuse the same public postal data for autofill and server validation. A
// provider timeout is not evidence that the owner's address is invalid.
export async function getPostOffices(pincode: string): Promise<PostOffice[]> {
  const response = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`, {
    signal: AbortSignal.timeout(8000),
    next: { revalidate: 3600 },
  });
  if (!response.ok) throw new Error("Postal lookup failed.");
  const [result] = await response.json();
  if (result?.Status === "Error") return [];
  if (result?.Status !== "Success" || !Array.isArray(result.PostOffice)) {
    throw new Error("Invalid postal response.");
  }
  return result.PostOffice;
}

export async function verifyCityStateForPincode(pincode: string, city: string, state: string) {
  const offices = await getPostOffices(pincode);
  const normalizedCity = city.trim().toLowerCase();
  const normalizedState = state.trim().toLowerCase();
  return offices.some((office) =>
    office.State?.trim().toLowerCase() === normalizedState &&
    [office.District, office.Name].some((value) => {
      const place = value?.trim().toLowerCase();
      return !!place && !!normalizedCity && (place.includes(normalizedCity) || normalizedCity.includes(place));
    })
  );
}
