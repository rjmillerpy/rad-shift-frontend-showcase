import type { ReactNode } from "react";
import { Frame } from "@/components/softtouch/Frame";
import { IconCap } from "@/components/softtouch/IconCap";
import { Icon } from "@/components/softtouch/Icon";
import { BRAND_NAME } from "@/lib/brand";

type Props = {
  title: string;
  children: ReactNode;
  entrance?: boolean;
  wide?: boolean;
};

export default function AccountFrame({
  title,
  children,
  entrance = false,
  wide = false,
}: Props) {
  return (
    <main className={`rs-access${wide ? " rs-access-wide" : ""}`}>
      <Frame className="rs-access-frame">
        <header className="rs-console-head">
          <IconCap accent><Icon name="logo" /></IconCap>
          <div className="rs-console-copy">
            {entrance ? (
              <>
                <strong className="rs-access-brand keep-case">{BRAND_NAME}</strong>
                <p>One social network. The same posts, many ways to read them.</p>
              </>
            ) : (
              <>
                <span className="rs-access-wordmark keep-case">{BRAND_NAME}</span>
                <h1>{title}</h1>
              </>
            )}
          </div>
        </header>
        {entrance && <h1 className="rs-access-title">{title}</h1>}
        {children}
      </Frame>
    </main>
  );
}
