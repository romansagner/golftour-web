// Obrázky odznaků /img/odznaky/{odznak}-{úroveň}.svg, jen úrovně, které odznak má.
import type { APIRoute } from 'astro';
import { data } from '../../../lib/db';
import { UROVNE } from '../../../lib/odznakyDruhy';
import { odznakSvg } from '../../../lib/odznakySvg';
export const getStaticPaths = async () => (await data()).odznaky.flatMap((d) => UROVNE.filter((_, i) => i > 0 && d.prahy[i - 1] != null).map((uroven) => ({ params: { soubor: `${d.klic}-${uroven}` }, props: { klic: d.klic, uroven } })));
export const GET: APIRoute = ({ props }) => new Response(odznakSvg(props.klic, props.uroven), { headers: { 'Content-Type': 'image/svg+xml' } });
