import { Category } from './types';

export type MatchSource =
  | 'history_upi'
  | 'history_merchant'
  | 'history_friend'
  | 'custom_category'
  | 'keyword'
  | 'upi_handle'
  | null;

export interface AutoCategoryPrediction {
  categoryId: string | null;
  reason: string | null;
  source: MatchSource;
  isLikelyMerchant: boolean;
}

const MERCHANT_VPA_REGEX =
  /(?:paytmqr|paytm\.s|bharatpe|razorpay|rzp\.|cashfree|billdesk|pinelabs|gpay-\d|pos\.|merchant|store|mart|shop|q\d{6,}|vyapar|okbiz|biz\.|mpos|easypay|juspay|ccavenue|payu|phonepe\.merchant|ybl\.|axl\.|ibl\.)/i;

const GENERIC_SHOP_NOISE_REGEX =
  /\b(?:pvt|ltd|llp|limited|private|upi|paytmqr|bharatpe|mr|mrs|ms|s\/o|d\/o|via|paid|to|from)\b/gi;

const CATEGORY_RULES: Array<{ categoryId: string; keywords: RegExp }> = [
  {
    categoryId: 'cat-food',
    keywords:
      /\b(zomato|swiggy|eatsure|magicpin|faasos|behrouz|oven\s*story|dominos?|pizza\s*hut|pizza|burger\s*king|burger|mcdonalds?|kfc|subway|starbucks|third\s*wave|blue\s*tokai|chaayos|chai|tea|coffee|cafe|cafeteria|canteen|mess|tiffin|dabba|restaurant|restro|eatery|bistro|dine|dining|dhaba|kitchen|biryani|momo|momos|dosa|idli|vada|paratha|thali|rolls?|shawarma|noodles|chinese|bakery|bake|cake|pastry|sweet|sweets|mithai|haldiram|bikanervala|barbeque\s*nation|ice\s*cream|baskin|naturals|juice|shake|lunch|dinner|breakfast|brunch|snacks?|food|meal|meals|pani\s*puri|chaat|samosa|lassi|hotel)\b/i,
  },
  {
    categoryId: 'cat-groceries',
    keywords:
      /\b(blinkit|zepto|instamart|bigbasket|bb\s*daily|bbnow|dmart|d-mart|reliance\s*smart|smart\s*bazaar|jiomart|more\s*retail|spencers?|star\s*bazaar|hyperpure|country\s*delight|milkbasket|mother\s*dairy|amul|nandini|kirana|supermarket|provision|general\s*store|ration|sabzi|vegetable|vegetables|veggies?|fruit|fruits|dairy|milk|paneer|curd|eggs?|chicken|mutton|fish|meat|fresh|mart|grocer|groceries|grocery|bakery\s*mart|organic)\b/i,
  },
  {
    categoryId: 'cat-travel',
    keywords:
      /\b(uber|ola|rapido|namma\s*yatri|blusmart|meru|indrive|auto|rickshaw|rikshaw|cab|taxi|metro|dmrc|bmtc|mmrc|irctc|uts|railway|rail|train|indigo|air\s*india|vistara|akasa|spicejet|flight|makemytrip|mmt|goibibo|easemytrip|yatra|cleartrip|redbus|abhibus|bus|petrol|diesel|fuel|hpcl|bpcl|indianoil|indian\s*oil|iocl|shell|nayara|cng|fastag|toll|parking|yulu|bounce|zoomcar|revv|puncture|car\s*wash|service\s*cent(?:er|re)|highway|travel|trip|commute|fare)\b/i,
  },
  {
    categoryId: 'cat-health',
    keywords:
      /\b(apollo|medplus|wellness\s*forever|pharmeasy|1mg|tata\s*1mg|netmeds|truemeds|pharmacy|pharma|medical|medicals|chemist|druggist|medicine|medicines|tablet|tablets|syrup|capsule|hospital|clinic|doctor|dr\.?\s+[a-z]|dentist|dental|eye\s*care|opticals?|pathology|diagnostic|diagnostics|dr\s*lal|thyrocare|metropolis|health|healthcare|lab|scan|x-ray|mri|blood\s*test|cult\.?fit|gold'?s?\s*gym|anytime\s*fitness|gym|fitness|yoga|protein|whey|supplement)\b/i,
  },
  {
    categoryId: 'cat-bills',
    keywords:
      /\b(jio|airtel|vodafone|bsnl|\bvi\b|act\s*fibernet|hathway|excitel|broadband|wi-?fi|internet|fiber|fibernet|recharge|postpaid|prepaid|electricity|power|bescom|tata\s*power|adani\s*power|mseb|msedcl|cesc|dhbvn|uhbvn|bses|tneb|water\s*bill|jal\s*board|gas\s*bill|indane|bharatgas|hp\s*gas|mahanagar\s*gas|igl|piped\s*gas|dth|tata\s*play|dish\s*tv|sun\s*direct|cred|credit\s*card|card\s*bill|emi|insurance|lic|policybazaar|acko|digit|municipal|property\s*tax|utility|utilities|bill|bills)\b/i,
  },
  {
    categoryId: 'cat-household',
    keywords:
      /\b(rent|house\s*rent|flat\s*rent|room\s*rent|maintenance|society|brokerage|pg\b|hostel|maid|househelp|cook|didi|bai|driver|watchman|guard|laundry|dry\s*clean|ironing|dhobi|plumber|electrician|carpenter|painter|pest\s*control|urban\s*company|urbanclap|nobroker|furniture|ikea|mattress|wakefit|curtain|utensil|hardware|paint|repair|cleaning|cylinder|gas\s*refill|household|home\s*need)\b/i,
  },
  {
    categoryId: 'cat-shopping',
    keywords:
      /\b(amazon|flipkart|myntra|ajio|meesho|nykaa|tata\s*cliq|snapdeal|urbanic|h&m|zara|uniqlo|zudio|westside|pantaloons|max\s*fashion|lifestyle|reliance\s*trends|shoppers\s*stop|decathlon|lenskart|titan|firstcry|pepperfry|croma|reliance\s*digital|vijay\s*sales|apple\s*store|boat|samsung|xiaomi|oneplus|clothes|clothing|apparel|garment|garments|shirt|tshirt|jeans|dress|shoes?|sneakers?|watch|jeweller|jewellery|electronics|mobile|phone|charger|earphone|headphone|laptop|shopping|mall|boutique|tailor|store|shop)\b/i,
  },
  {
    categoryId: 'cat-entertainment',
    keywords:
      /\b(bookmyshow|district|paytm\s*insider|pvr|inox|cinepolis|cinema|multiplex|movie|movies|film|theatre|concert|event|show|standup|netflix|amazon\s*prime|prime\s*video|hotstar|jiohotstar|disney|sonyliv|zee5|jiocinema|spotify|apple\s*music|youtube\s*premium|crunchyroll|audible|steam|playstation|psn|xbox|valorant|bgmi|game|gaming|bowling|amusement|club|pub|bar|beer|lounge|party)\b/i,
  },
  {
    categoryId: 'cat-education',
    keywords:
      /\b(school|college|university|tuition|coaching|allen|resonance|akash|unacademy|physicswallah|byju|udemy|coursera|edx|scaler|book|books|bookstore|crossword|stationery|notebook|pen|print|printing|xerox|photocopy|exam|form\s*fee|tuition\s*fee|college\s*fee|fees?|admission|library|course|class|classes|education|study)\b/i,
  },
  {
    categoryId: 'cat-gifts',
    keywords:
      /\b(gift|gifts|birthday|bday|anniversary|wedding|shaadi|shagun|rakhi|diwali|holi|christmas|eid|ferns\s*n\s*petals|fnp|flower|flowers|bouquet|chocolate|chocolates|teddy|hamper|donation|charity|temple|mandir|prasad|pooja|puja)\b/i,
  },
  {
    categoryId: 'cat-transfers',
    keywords:
      /\b(self\s*transfer|own\s*account|wallet\s*load|add\s*money|atm|cash\s*withdrawal|deposit|transfer)\b/i,
  },
];

export function normalizeMerchantKey(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .toLowerCase()
    .replace(GENERIC_SHOP_NOISE_REGEX, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isMerchantLikeVpa(upiId: string | null | undefined): boolean {
  if (!upiId) return false;
  return MERCHANT_VPA_REGEX.test(upiId);
}

/**
 * Predicts the best category offline from merchant/shop name, purpose, note, UPI ID,
 * and the user's own custom categories.
 */
export function predictCategoryFromSignals(params: {
  merchant?: string | null;
  purpose?: string | null;
  note?: string | null;
  upiId?: string | null;
  customCategories?: Category[];
}): AutoCategoryPrediction {
  const merchant = params.merchant ?? '';
  const purpose = params.purpose ?? '';
  const note = params.note ?? '';
  const upiId = params.upiId ?? '';

  const vpaPrefix = upiId ? upiId.split('@')[0].replace(/[._-]/g, ' ') : '';
  const haystack = `${merchant} ${purpose} ${note} ${vpaPrefix}`.trim();
  const isMerchant =
    isMerchantLikeVpa(upiId) ||
    /\b(pvt|ltd|llp|store|mart|cafe|restaurant|hotel|pharmacy|medical|clinic|hospital|motors|fuel|petrol|services?|enterprises?|traders?|bakery|supermarket|salon|gym|cinema|station|agency)\b/i.test(
      merchant,
    );

  if (!haystack) {
    return { categoryId: null, reason: null, source: null, isLikelyMerchant: isMerchant };
  }

  // 1. User-created custom categories match first (e.g., "Gym", "Pets", "Tea")
  const lowerHay = haystack.toLowerCase();
  if (params.customCategories && params.customCategories.length > 0) {
    for (const cat of params.customCategories) {
      if (cat.isDefault) continue;
      const name = cat.name.trim().toLowerCase();
      if (name.length >= 3) {
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(lowerHay)) {
          return {
            categoryId: cat.id,
            reason: `Auto: ${cat.name}`,
            source: 'custom_category',
            isLikelyMerchant: isMerchant,
          };
        }
      }
    }
  }

  // 2. High-precision Indian shop/brand/keyword dictionary
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.test(haystack)) {
      return {
        categoryId: rule.categoryId,
        reason: merchant && rule.keywords.test(merchant) ? 'Auto from shop' : 'Auto detected',
        source: isMerchant && rule.keywords.test(vpaPrefix) ? 'upi_handle' : 'keyword',
        isLikelyMerchant: isMerchant || rule.categoryId !== 'cat-transfers',
      };
    }
  }

  return {
    categoryId: null,
    reason: null,
    source: null,
    isLikelyMerchant: isMerchant,
  };
}
