// České telefonní číslo z kontakt.json ("733630874")
export const tel = (n?: string | null) => (n ? `+420 ${n.replace(/\D/g, '').replace(/(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3')}` : null);
export const telHref = (n?: string | null) => (n ? `tel:+420${n.replace(/\D/g, '')}` : undefined);
