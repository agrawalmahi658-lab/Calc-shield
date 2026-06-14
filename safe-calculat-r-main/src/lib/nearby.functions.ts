import { createServerFn } from "@tanstack/react-start";

export interface NearbyPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  phone?: string;
}

export const searchNearby = createServerFn({ method: "POST" })
  .inputValidator((input: { lat: number; lng: number; type: "hospital" | "police" }) => {
    if (typeof input.lat !== "number" || typeof input.lng !== "number") {
      throw new Error("Invalid coordinates");
    }
    if (input.type !== "hospital" && input.type !== "police") {
      throw new Error("Invalid type");
    }
    return input;
  })
  .handler(async ({ data }): Promise<{ places: NearbyPlace[] }> => {
    const LOVABLE_API_KEY = process.env.LOVABLE_API_KEY;
    const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY;
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");
    if (!GOOGLE_MAPS_API_KEY) throw new Error("GOOGLE_MAPS_API_KEY not configured");

    const res = await fetch(
      "https://connector-gateway.lovable.dev/google_maps/places/v1/places:searchNearby",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "X-Connection-Api-Key": GOOGLE_MAPS_API_KEY,
          "Content-Type": "application/json",
          "X-Goog-FieldMask":
            "places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.nationalPhoneNumber,places.internationalPhoneNumber",
        },
        body: JSON.stringify({
          includedTypes: [data.type],
          maxResultCount: 15,
          rankPreference: "DISTANCE",
          locationRestriction: {
            circle: {
              center: { latitude: data.lat, longitude: data.lng },
              radius: 8000,
            },
          },
        }),
      },
    );

    if (!res.ok) {
      const t = await res.text();
      throw new Error(`Places API failed [${res.status}]: ${t}`);
    }
    const json = (await res.json()) as {
      places?: Array<{
        id: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        location?: { latitude: number; longitude: number };
        rating?: number;
        nationalPhoneNumber?: string;
        internationalPhoneNumber?: string;
      }>;
    };

    const places: NearbyPlace[] = (json.places ?? [])
      .filter((p) => p.location)
      .map((p) => ({
        id: p.id,
        name: p.displayName?.text ?? "Unknown",
        address: p.formattedAddress ?? "",
        lat: p.location!.latitude,
        lng: p.location!.longitude,
        rating: p.rating,
        phone: p.nationalPhoneNumber ?? p.internationalPhoneNumber,
      }));

    return { places };
  });
