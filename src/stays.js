export const defaultVillas = [
  { id: 'garden-hideaway', name: 'Garden Hideaway', detail: 'A tucked-away garden suite for two', nightlyRatePhp: 2000, image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1000&q=85', tag: 'A little more private' },
  { id: 'ocean-house', name: 'Ocean House', detail: 'Wake up to the water, right outside', nightlyRatePhp: 5000, image: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1000&q=85', tag: 'Our most-loved stay' },
  { id: 'palm-residence', name: 'The Palm Residence', detail: 'Room for everyone, with room to spare', nightlyRatePhp: 10000, image: 'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=85', tag: 'A little extra room' },
];

export function villasFromResponse(result) {
  if (Array.isArray(result?.villas)) return result.villas;
  if (result?.rates && typeof result.rates === 'object' && !Array.isArray(result.rates)) {
    return defaultVillas.map((villa) => ({
      ...villa,
      nightlyRatePhp: Number.isSafeInteger(result.rates[villa.name]) && result.rates[villa.name] > 0
        ? result.rates[villa.name]
        : villa.nightlyRatePhp,
    }));
  }
  throw new Error('The villa catalog response was invalid. Please restart the API server.');
}
