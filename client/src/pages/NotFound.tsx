import { ButtonLink } from "../components/ui";
import { useTitle } from "../lib/hooks";

export default function NotFound({ what = "Nothing lives at this address." }: { what?: string }) {
  useTitle("Page not found");
  return (
    <div className="wrap grid items-center gap-8 pt-16 md:grid-cols-12 md:pt-24">
      <div className="md:col-span-7"><h1 className="text-[clamp(3.8rem,12vw,10rem)]">Page not found</h1><p className="mb-8 mt-5 max-w-[46ch] text-xl">{what}</p><ButtonLink to="/" primary>Go to the start page</ButtonLink></div>
      <p aria-hidden className="relative mx-auto grid aspect-square w-full max-w-80 place-items-center md:col-span-5"><img src="/assets/kenney/selector.png" alt="" className="absolute inset-0 size-full [image-rendering:auto]" /><span className="head translate-y-[8%] text-[10rem] text-red">404</span></p>
    </div>
  );
}
