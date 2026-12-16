import { themeManifestEndpoint } from "@wocart/theme/astro";
import { theme } from "@/theme/theme";

export const prerender = true;
export const GET = themeManifestEndpoint(theme);
