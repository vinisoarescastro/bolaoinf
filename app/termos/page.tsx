import { redirect } from "next/navigation";

/** Os termos de uso fazem parte do regulamento. */
export default function Termos() {
  redirect("/regulamento");
}
