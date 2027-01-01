// Všechny termíny tour do kalendáře. Zůstávají v něm i odehrané turnaje a loňská tour, aby odběratelům kalendář nezmizel.
import { data, dnes, type Tour } from '../../../lib/db';
import { ics, odpovedIcs } from '../../../lib/kalendarSoubor';
export async function getStaticPaths() {
  const { tours } = await data();
  return tours.filter((t) => t.ROK >= Number(dnes().slice(0, 4)) - 1).map((t) => ({ params: { rok: String(t.ROK), slug: t.slug }, props: { tour: t } }));
}
export const GET = async ({ props }: { props: { tour: Tour } }) => {
  const { turnaje } = await data();
  return odpovedIcs(ics(turnaje.filter((t) => t.tourIds.includes(props.tour.TOUR_ID)), props.tour.NAZEV, props.tour));
};
