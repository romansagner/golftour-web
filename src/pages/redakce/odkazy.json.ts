// Nabídky odkazů pro editor článků: jen stránky, které na webu opravdu jsou
import { odkazy } from '../../lib/odkazy';
export const GET = async () => new Response(JSON.stringify(await odkazy()), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
