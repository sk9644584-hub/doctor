const WHO_BASE =
  process.env.WHO_API_BASE || "https://ghoapi.azureedge.net/api";

export interface WHOIndicator {
  code: string;
  name: string;
}

export interface WHODataPoint {
  country: string;
  year: string;
  value: string;
  dimension: string;
}

// Common disease-related WHO indicator codes
const DISEASE_INDICATOR_MAP: Record<string, string[]> = {
  malaria: ["MALARIA_EST_DEATHS", "MALARIA_EST_INCIDENCE"],
  tuberculosis: ["TB_1", "MDG_0000000020"],
  hiv: ["HIV_0000000001", "HIV_0000000026"],
  diabetes: ["NCD_BMI_30A", "NCD_GLUC_04"],
  cancer: ["NCDMORT3070"],
  cardiovascular: ["NCDMORT3070", "BP_04"],
  respiratory: ["SDGAIRBOD", "WHOSIS_000002"],
  default: ["WHOSIS_000001", "WHOSIS_000002", "NCDMORT3070"],
};

function findIndicatorCodes(disease: string): string[] {
  const lower = disease.toLowerCase();
  for (const [key, codes] of Object.entries(DISEASE_INDICATOR_MAP)) {
    if (lower.includes(key)) return codes;
  }
  return DISEASE_INDICATOR_MAP.default;
}

export async function searchIndicators(
  searchTerm: string
): Promise<WHOIndicator[]> {
  try {
    const url = `${WHO_BASE}/Indicator?$filter=contains(IndicatorName,'${encodeURIComponent(searchTerm)}')`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];

    const data = await res.json();
    const values = data.value || [];

    return values.slice(0, 5).map((v: Record<string, string>) => ({
      code: v.IndicatorCode,
      name: v.IndicatorName,
    }));
  } catch (error) {
    console.error("WHO indicator search error:", error);
    return [];
  }
}

export async function getIndicatorData(
  indicatorCode: string
): Promise<WHODataPoint[]> {
  try {
    // Get recent global data (last 5 years)
    const url = `${WHO_BASE}/${indicatorCode}?$filter=SpatialDimType eq 'COUNTRY' and TimeDimensionValue ge '2018'&$top=20`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];

    const data = await res.json();
    const values = data.value || [];

    return values.map((v: Record<string, string>) => ({
      country: v.SpatialDim || "Global",
      year: v.TimeDim || v.TimeDimensionValue || "",
      value: v.NumericValue?.toString() || v.Value || "",
      dimension: v.Dim1 || "",
    }));
  } catch (error) {
    console.error("WHO indicator data error:", error);
    return [];
  }
}

export async function getWHOData(disease: string) {
  const codes = findIndicatorCodes(disease);

  // Fetch data for all relevant indicators in parallel
  const indicatorResults = await Promise.all(
    codes.map(async (code) => {
      const data = await getIndicatorData(code);
      return { code, data: data.slice(0, 10) };
    })
  );

  // Also try to search for disease-specific indicators
  const searchResults = await searchIndicators(disease);

  return {
    indicators: indicatorResults,
    relatedIndicators: searchResults,
    source: "WHO Global Health Observatory (GHO)",
  };
}
