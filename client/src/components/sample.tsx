import { useSearchParams } from "react-router";
import { useConfig, useMe } from "../lib/hooks";
import { Button, SampleTag } from "./ui";

/** Lets visitors look at sample data. It never mixes with real people. */
export function useSample() {
  const [params, setParams] = useSearchParams();
  const me = useMe();
  const demoOn = useConfig()?.features.demo;
  const on = params.get("sample") === "1" && !!demoOn;
  const toggle = !me?.isSample && demoOn ? <Button small onClick={() => setParams(on ? {} : { sample: "1" })}>{on ? "Show real entries" : "Show sample data"}</Button> : null;
  const note = on || me?.isSample ? <p className="mb-6 text-grey"><SampleTag className="mr-2" />The people and results here are invented, to show how this page works.</p> : null;
  return { on, toggle, note, suffix: on ? "?sample=1" : "" };
}
