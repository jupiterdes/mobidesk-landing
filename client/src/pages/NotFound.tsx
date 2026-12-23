import { ButtonLink } from "../components/ui";
import { useTitle } from "../lib/hooks";

export default function NotFound({ what = "There is nothing at this address." }: { what?: string }) {
  useTitle("Page not found");
  return (
    <div className="wrap grid items-center gap-10 pt-12 md:grid-cols-2">
      <div><h1 className="text-4xl md:text-6xl">Page not found</h1><p className="mb-8 mt-5 max-w-[46ch] text-lg text-dust">{what}</p><ButtonLink to="/" primary>Go to the start page</ButtonLink></div>
      <img src="/space/moon.jpg" width={800} height={1220} alt="" className="mx-auto h-[min(70vh,36rem)] w-auto" />
    </div>
  );
}
