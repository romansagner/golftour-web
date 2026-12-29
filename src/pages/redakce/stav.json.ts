// Čas, ke kterému web odpovídá databázi. Redakce podle něj pozná, že se publikovaný článek už objevil na webu.
import { data, nacteno } from '../../lib/db';
export async function GET() {
  await data();
  return new Response(JSON.stringify({ nacteno }));
}
