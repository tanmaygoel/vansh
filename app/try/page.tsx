import { permanentRedirect } from "next/navigation";

/** The address of the old trial, which was shared before everyone could start a family. */
export default function Try() {
  permanentRedirect("/start");
}
