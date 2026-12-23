import { OrbitMap } from "../components/art";
import { ButtonLink } from "../components/ui";
import { useTitle } from "../lib/hooks";

export default function NotFound({ what = "Nothing orbits at this address." }: { what?: string }) {
  useTitle("Page not found");
  return (
    <div className="sky"><div className="wrap grid items-center gap-8 pt-12 md:grid-cols-2">
      <div><h1 className="text-3xl md:text-5xl">Page not found</h1><p className="mb-8 mt-5 max-w-[46ch] text-lg text-dust">{what}</p><ButtonLink to="/" primary>Go to the start page</ButtonLink></div>
      <OrbitMap items={[]} centre="404" className="mx-auto w-full max-w-96" />
    </div></div>
  );
}
