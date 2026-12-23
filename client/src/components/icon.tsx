import type { ReactNode } from "react";
export const IconButton = ({ label, ...p }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) => <button type="button" aria-label={label} {...p} className="grid size-11 place-items-center rounded-full enabled:hover:bg-line disabled:text-line" />;
