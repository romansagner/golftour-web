// Podklady tabulky rekordů pro filtry v prohlížeči (/rekordy/data.json)
import { dataRekordu } from '../../lib/rekordyData';
export const GET = async () => new Response(JSON.stringify(await dataRekordu()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
