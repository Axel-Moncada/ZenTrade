import { permanentRedirect } from "next/navigation";

// /es no tiene landing propia: el contenido en español vive en /es/blog y los hubs /es/*
export default function SpanishHome() {
  permanentRedirect("/es/blog");
}
