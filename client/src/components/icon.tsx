import type { ReactNode } from "react";
export const IconButton = ({ label, ...p }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) => <button type="button" aria-label={label} {...p} className="grid size-11 place-items-center enabled:hover:bg-red enabled:hover:text-navy disabled:text-line" />;
