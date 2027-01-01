// Termín turnaje do kalendáře (jen turnaje, které ještě neproběhly)
import { data, dnes, type Turnaj } from '../../lib/db';
import { ics, odpovedIcs } from '../../lib/kalendarSoubor';
export async function getStaticPaths() {
  const { turnaje } = await data();
  return turnaje.filter((t) => (t.DATUM_DO ?? t.DATUM_OD) >= dnes()).map((t) => ({ params: { slug: t.url.split('/')[2] }, props: { t } }));
}
export const GET = ({ props }: { props: { t: Turnaj } }) => odpovedIcs(ics([props.t], 'GolfTour.cz'));
