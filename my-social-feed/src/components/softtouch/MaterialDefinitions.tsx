import { FILTER_MARKUP } from "@/lib/softtouch/filterMarkup";

export function MaterialDefinitions() {
  return (
    <svg
      className="defs"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
    >
      <defs dangerouslySetInnerHTML={{ __html: FILTER_MARKUP }} />
    </svg>
  );
}
