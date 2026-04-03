const FDA_BASE = "https://api.fda.gov";

function getApiKeyParam(): string {
  const key = process.env.FDA_API_KEY;
  return key ? `&api_key=${key}` : "";
}

export interface FDADrugEvent {
  drug: string;
  reactions: string[];
  serious: boolean;
  outcome: string;
}

export interface FDADrugLabel {
  brandName: string;
  genericName: string;
  indications: string;
  warnings: string;
}

export async function searchDrugEvents(
  disease: string
): Promise<FDADrugEvent[]> {
  try {
    const query = encodeURIComponent(
      `patient.reaction.reactionmeddrapt:"${disease}"`
    );
    const url = `${FDA_BASE}/drug/event.json?search=${query}&limit=5${getApiKeyParam()}`;

    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];

    const data = await res.json();
    const results = data.results || [];

    return results.map((r: Record<string, unknown>) => {
      const drugs = (r.patient as Record<string, unknown[]>)?.drug || [];
      const reactions = (r.patient as Record<string, unknown[]>)?.reaction || [];
      return {
        drug:
          (drugs[0] as Record<string, unknown>)?.medicinalproduct || "Unknown",
        reactions: reactions
          .slice(0, 3)
          .map(
            (rx: unknown) =>
              (rx as Record<string, string>).reactionmeddrapt || ""
          ),
        serious: r.serious === "1",
        outcome:
          (r as Record<string, string>).seriousnessdeath === "1"
            ? "Death"
            : (r as Record<string, string>).seriousnesshospitalization === "1"
            ? "Hospitalization"
            : "Other",
      };
    });
  } catch (error) {
    console.error("FDA drug events error:", error);
    return [];
  }
}

export async function searchDrugLabels(
  disease: string
): Promise<FDADrugLabel[]> {
  try {
    const query = encodeURIComponent(
      `indications_and_usage:"${disease}"`
    );
    const url = `${FDA_BASE}/drug/label.json?search=${query}&limit=5${getApiKeyParam()}`;

    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];

    const data = await res.json();
    const results = data.results || [];

    return results.map((r: Record<string, unknown>) => ({
      brandName:
        ((r.openfda as Record<string, string[]>)?.brand_name || [])[0] ||
        "Unknown",
      genericName:
        ((r.openfda as Record<string, string[]>)?.generic_name || [])[0] ||
        "Unknown",
      indications: ((r.indications_and_usage as string[]) || [])[0]?.slice(0, 300) || "",
      warnings: ((r.warnings as string[]) || [])[0]?.slice(0, 300) || "",
    }));
  } catch (error) {
    console.error("FDA drug labels error:", error);
    return [];
  }
}

export async function getFDAData(disease: string) {
  const [events, labels] = await Promise.all([
    searchDrugEvents(disease),
    searchDrugLabels(disease),
  ]);

  return {
    adverseEvents: events,
    drugLabels: labels,
    source: "FDA OpenAPI (open.fda.gov)",
  };
}
