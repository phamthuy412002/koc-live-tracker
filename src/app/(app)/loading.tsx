/** Shown the moment a menu link is clicked, while the page renders on the server. */
export default function Loading() {
  return (
    <div role="status" aria-label="Đang tải" className="flex animate-pulse flex-col gap-6">
      <div className="h-8 w-72 rounded-lg bg-[#e8e8e3]" />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl bg-[#efefea]" />)}
      </div>
      <div className="h-80 rounded-xl bg-[#efefea]" />
    </div>
  );
}
