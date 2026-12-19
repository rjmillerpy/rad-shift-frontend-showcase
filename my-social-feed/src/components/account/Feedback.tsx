import { Icon } from "@/components/softtouch/Icon";
import { IconCap } from "@/components/softtouch/IconCap";

type Props = {
  error?: string;
  success?: string;
  id?: string;
};

export default function Feedback({ error, success, id }: Props) {
  if (!error && !success) return null;

  return (
    <div
      id={id}
      className="rs-access-feedback"
      role={error ? "alert" : "status"}
      aria-atomic="true"
    >
      <IconCap><Icon name={error ? "warning" : "check"} /></IconCap>
      <p>{error || success}</p>
    </div>
  );
}
