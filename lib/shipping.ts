import { z } from "zod";

export const NEPAL_ADDRESS_DATA: Record<
  string,
  Record<string, readonly string[]>
> = {
  "Koshi Province": {
    Bhojpur: ["Bhojpur"],
    Dhankuta: ["Dhankuta"],
    Ilam: ["Ilam", "Suryodaya"],
    Jhapa: ["Bhadrapur", "Birtamod", "Damak", "Mechinagar"],
    Morang: ["Belbari", "Biratnagar", "Urlabari"],
    Sankhuwasabha: ["Khandbari"],
    Sunsari: ["Dharan", "Inaruwa", "Itahari"],
    Udayapur: ["Katari", "Triyuga"],
  },
  "Madhesh Province": {
    Bara: ["Kalaiya", "Jeetpur Simara"],
    Dhanusha: ["Janakpurdham"],
    Mahottari: ["Jaleshwar"],
    Parsa: ["Birgunj"],
    Rautahat: ["Gaur"],
    Saptari: ["Rajbiraj"],
    Sarlahi: ["Malangwa"],
    Siraha: ["Lahan", "Siraha"],
  },
  "Bagmati Province": {
    Bhaktapur: ["Bhaktapur", "Madhyapur Thimi", "Suryabinayak"],
    Chitwan: ["Bharatpur", "Khairahani", "Ratnanagar"],
    Dhading: ["Nilkantha"],
    Kathmandu: ["Kathmandu"],
    Kavrepalanchok: ["Banepa", "Dhulikhel", "Panauti"],
    Lalitpur: ["Lalitpur", "Godawari", "Mahalaxmi"],
    Makwanpur: ["Hetauda"],
    Sindhupalchok: ["Chautara Sangachokgadhi"],
  },
  "Gandaki Province": {
    Baglung: ["Baglung"],
    Gorkha: ["Gorkha"],
    Kaski: ["Pokhara"],
    Nawalpur: ["Kawasoti", "Gaindakot"],
    Syangja: ["Putalibazar", "Waling"],
    Tanahun: ["Byas", "Shuklagandaki"],
  },
  "Lumbini Province": {
    Banke: ["Nepalgunj", "Kohalpur"],
    Bardiya: ["Gulariya"],
    Dang: ["Ghorahi", "Tulsipur"],
    Gulmi: ["Resunga"],
    Kapilvastu: ["Kapilvastu", "Banganga"],
    Palpa: ["Tansen"],
    Rupandehi: ["Butwal", "Siddharthanagar", "Tilottama"],
  },
  "Karnali Province": {
    Dailekh: ["Narayan"],
    Jajarkot: ["Bheri"],
    Jumla: ["Chandannath"],
    Kalikot: ["Khandachakra"],
    Salyan: ["Sharada"],
    Surkhet: ["Birendranagar"],
  },
  "Sudurpashchim Province": {
    Achham: ["Mangalsen"],
    Dadeldhura: ["Amargadhi"],
    Doti: ["Dipayal Silgadhi"],
    Kailali: ["Dhangadhi", "Tikapur"],
    Kanchanpur: ["Bhimdatta", "Shuklaphanta"],
    Baitadi: ["Dasharathchand"],
    Bajhang: ["Jaya Prithvi"],
  },
};

export const KATHMANDU_VALLEY_DISTRICTS = [
  "Kathmandu",
  "Lalitpur",
  "Bhaktapur",
] as const;

function normalizeDistrictName(district: string) {
  return district.normalize("NFKC").trim().toLowerCase();
}

const kathmanduValleyDistricts = new Set(
  KATHMANDU_VALLEY_DISTRICTS.map(normalizeDistrictName)
);

const hasRecognizableText = (value: string) => {
  const letters = value.match(/\p{L}/gu) ?? [];
  const latinText = value.replace(/[^a-z]/gi, "").toLowerCase();
  const latinWords = value.match(/[a-z]+/gi) ?? [];
  return (
    letters.length >= 3 &&
    !/(.)\1{3,}/u.test(value) &&
    !latinWords.some((word) => /[bcdfghjklmnpqrstvwxyz]{4,}/i.test(word)) &&
    !/(qwerty|asdfg|zxcvb|test|lorem|placeholder|xxxx)/.test(latinText) &&
    (!latinText || /[aeiouy]/.test(latinText))
  );
};

const addressTextSchema = (fieldName: string, minLength: number) =>
  z
    .string()
    .trim()
    .min(minLength, `${fieldName} must be at least ${minLength} characters.`)
    .max(160, `${fieldName} must be 160 characters or fewer.`)
    .regex(
      /^[\p{L}\p{N}][\p{L}\p{N}\s,.'#/-]*$/u,
      `${fieldName} contains unsupported characters.`
    )
    .refine(
      hasRecognizableText,
      `${fieldName} must be recognizable; avoid repeated characters or 4+ consecutive consonants.`
    );

export const shippingAddressSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, "Enter the recipient's full name.")
      .max(100, "Name must be 100 characters or fewer.")
      .regex(
        /^\p{L}+(?:[ .'-]\p{L}+)+$/u,
        "Enter a full name using at least two words."
      )
      .refine(
        hasRecognizableText,
        "Enter a recognizable recipient name; avoid repeated characters or 4+ consecutive consonants."
      ),
    phone: z
      .string()
      .trim()
      .regex(
        /^(?:98|97)\d{8}$/,
        "Enter a valid 10-digit Nepali mobile number starting with 98 or 97."
      ),
    province: z.string().min(1, "Select a province."),
    district: z.string().min(1, "Select a district."),
    city: z.string().min(1, "Select a city or municipality."),
    street: addressTextSchema("Street / tole", 4),
    wardLandmark: addressTextSchema("Ward / landmark", 3),
  })
  .superRefine((address, context) => {
    const districts = NEPAL_ADDRESS_DATA[address.province];
    if (!districts) {
      context.addIssue({
        code: "custom",
        path: ["province"],
        message: "Select a valid Nepal province.",
      });
      return;
    }

    const municipalities = districts[address.district];
    if (!municipalities) {
      context.addIssue({
        code: "custom",
        path: ["district"],
        message: "Select a district in the chosen province.",
      });
      return;
    }

    if (!municipalities.includes(address.city)) {
      context.addIssue({
        code: "custom",
        path: ["city"],
        message: "Select a city or municipality in the chosen district.",
      });
    }
  });

export type ShippingAddressInput = z.infer<typeof shippingAddressSchema>;

export interface ShippingTotals {
  shippingFee: number;
  grandTotal: number;
  isFreeShipping: boolean;
}

export function calculateShippingTotals(
  subtotal: number,
  district: string
): ShippingTotals {
  const isFreeShipping = subtotal >= 3500;
  const isKathmanduValley = kathmanduValleyDistricts.has(
    normalizeDistrictName(district)
  );
  const shippingFee = isFreeShipping ? 0 : isKathmanduValley ? 100 : 200;

  return {
    shippingFee,
    grandTotal: Number((subtotal + shippingFee).toFixed(2)),
    isFreeShipping,
  };
}

export function calculateShippingFee(subtotal: number, district: string) {
  return calculateShippingTotals(subtotal, district).shippingFee;
}

export function calculateGrandTotal(subtotal: number, district: string) {
  return calculateShippingTotals(subtotal, district).grandTotal;
}
