import { Skeleton } from "../components/ui/skeleton";

export default function AppLoading() {
  return (
    <div role="status" aria-label="Loading NestDesk" className="landing min-h-dvh">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-5">
        <Skeleton className="h-8 w-36" />
        <Skeleton className="h-10 w-24 rounded-lg" />
      </div>
      <div className="home-hero">
        <div className="home-copy flex w-full flex-col items-center gap-5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-[10vw] min-h-16 max-h-36 w-full max-w-2xl rounded-2xl" />
          <Skeleton className="h-16 w-11/12 max-w-xl" />
          <div className="flex w-full max-w-sm gap-3">
            <Skeleton className="h-11 w-1/2 rounded-lg" />
            <Skeleton className="h-11 w-1/2 rounded-lg" />
          </div>
          <Skeleton className="h-4 w-44" />
        </div>
        <Skeleton className="mx-auto h-[30rem] w-full max-w-[67rem] rounded-2xl" />
      </div>
    </div>
  );
}
