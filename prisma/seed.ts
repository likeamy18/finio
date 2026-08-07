import "dotenv/config";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import { PrismaClient } from "../src/generated/prisma/client";
import * as path from "path";

const url = process.env.DATABASE_URL ?? `file:${path.resolve(__dirname, "../dev.db")}`;
const adapter = new PrismaLibSql({ url });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = new PrismaClient({ adapter } as any);

const CATEGORIES = [
  {
    name: "Food & Dining",
    color: "#f97316",
    icon: "🍽️",
    sortOrder: 1,
    children: [
      { name: "Restaurants", color: "#fb923c", icon: "🍜", sortOrder: 1 },
      { name: "Groceries", color: "#fbbf24", icon: "🛒", sortOrder: 2 },
      { name: "Food Delivery", color: "#f59e0b", icon: "🛵", sortOrder: 3 },
      { name: "Coffee & Tea", color: "#d97706", icon: "☕", sortOrder: 4 },
    ],
  },
  {
    name: "Transport",
    color: "#3b82f6",
    icon: "🚌",
    sortOrder: 2,
    children: [
      { name: "Mass Transit", color: "#60a5fa", icon: "🚇", sortOrder: 1 },
      { name: "Fuel", color: "#2563eb", icon: "⛽", sortOrder: 2 },
    ],
  },
  {
    name: "Shopping",
    color: "#8b5cf6",
    icon: "🛍️",
    sortOrder: 3,
    children: [
      { name: "Clothing & Accessories", color: "#a78bfa", icon: "👕", sortOrder: 1 },
      { name: "Online Shopping", color: "#c4b5fd", icon: "📦", sortOrder: 2 },
      { name: "Baby & Kids", color: "#f9a8d4", icon: "👶", sortOrder: 3 },
    ],
  },
  {
    name: "Entertainment",
    color: "#ec4899",
    icon: "🎬",
    sortOrder: 4,
    children: [
      { name: "Streaming Services", color: "#f472b6", icon: "📺", sortOrder: 1 },
      { name: "Events & Movies", color: "#db2777", icon: "🎭", sortOrder: 2 },
    ],
  },
  {
    name: "Health & Medical",
    color: "#10b981",
    icon: "🏥",
    sortOrder: 5,
    children: [
      { name: "Medical Services", color: "#34d399", icon: "👨‍⚕️", sortOrder: 1 },
      { name: "Pharmacy", color: "#6ee7b7", icon: "💊", sortOrder: 2 },
      { name: "Fitness", color: "#059669", icon: "🏃", sortOrder: 3 },
    ],
  },
  {
    name: "Utilities & Bills",
    color: "#64748b",
    icon: "🏠",
    sortOrder: 6,
    children: [
      { name: "Electricity", color: "#94a3b8", icon: "⚡", sortOrder: 1 },
      { name: "Internet & Mobile", color: "#475569", icon: "📱", sortOrder: 2 },
      { name: "Rent", color: "#334155", icon: "🏢", sortOrder: 3 },
      { name: "Water & Gas", color: "#b0bec5", icon: "💧", sortOrder: 4 },
    ],
  },
  {
    name: "Travel",
    color: "#06b6d4",
    icon: "✈️",
    sortOrder: 7,
    children: [
      { name: "Flights", color: "#22d3ee", icon: "🛫", sortOrder: 1 },
      { name: "Hotels", color: "#0891b2", icon: "🏨", sortOrder: 2 },
    ],
  },
  {
    name: "Finance",
    color: "#14b8a6",
    icon: "💰",
    sortOrder: 8,
    children: [
      { name: "Bank Fees", color: "#2dd4bf", icon: "🏦", sortOrder: 1 },
      { name: "Insurance", color: "#0d9488", icon: "🛡️", sortOrder: 2 },
    ],
  },
  {
    name: "Education",
    color: "#eab308",
    icon: "📚",
    sortOrder: 9,
    children: [
      { name: "Software & Subscriptions", color: "#a3e635", icon: "🖥️", sortOrder: 1 },
    ],
  },
  { name: "Home", color: "#84cc16", icon: "🏡", sortOrder: 10, children: [] },
  {
    name: "Beauty & Personal Care",
    color: "#d946ef",
    icon: "💄",
    sortOrder: 11,
    children: [
      { name: "Hair & Nails", color: "#e879f9", icon: "💇", sortOrder: 1 },
      { name: "Skincare & Cosmetics", color: "#c026d3", icon: "🧴", sortOrder: 2 },
      { name: "Personal Care Essentials", color: "#a21caf", icon: "🧻", sortOrder: 3 },
    ],
  },
  { name: "Uncategorized", color: "#9ca3af", icon: "❓", sortOrder: 99, children: [] },
];

const KEYWORD_RULES: {
  categoryName: string;
  keyword: string;
  matchType: string;
  priority: number;
}[] = [
  // Groceries
  { categoryName: "Groceries", keyword: "7-ELEVEN", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "7eleven", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "全家", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "FAMILY MART", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "萊爾富", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "HI-LIFE", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "OK MART", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "全聯", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "COSTCO", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "大潤發", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "愛買", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "頂好", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "CARREFOUR", matchType: "contains", priority: 10 },
  { categoryName: "Groceries", keyword: "家樂福", matchType: "contains", priority: 10 },
  // Food Delivery
  { categoryName: "Food Delivery", keyword: "UBER EATS", matchType: "contains", priority: 10 },
  { categoryName: "Food Delivery", keyword: "UBEREATS", matchType: "contains", priority: 10 },
  { categoryName: "Food Delivery", keyword: "foodpanda", matchType: "contains", priority: 10 },
  { categoryName: "Food Delivery", keyword: "熊貓", matchType: "contains", priority: 10 },
  // Coffee & Tea
  { categoryName: "Coffee & Tea", keyword: "STARBUCKS", matchType: "contains", priority: 10 },
  { categoryName: "Coffee & Tea", keyword: "星巴克", matchType: "contains", priority: 10 },
  { categoryName: "Coffee & Tea", keyword: "CAMA", matchType: "contains", priority: 10 },
  { categoryName: "Coffee & Tea", keyword: "路易莎", matchType: "contains", priority: 10 },
  { categoryName: "Coffee & Tea", keyword: "50嵐", matchType: "contains", priority: 10 },
  { categoryName: "Coffee & Tea", keyword: "清心", matchType: "contains", priority: 10 },
  { categoryName: "Coffee & Tea", keyword: "KICHI COFFEE", matchType: "contains", priority: 10 },
  // Mass Transit
  { categoryName: "Mass Transit", keyword: "MRT", matchType: "contains", priority: 10 },
  { categoryName: "Mass Transit", keyword: "捷運", matchType: "contains", priority: 10 },
  { categoryName: "Mass Transit", keyword: "悠遊卡", matchType: "contains", priority: 10 },
  { categoryName: "Mass Transit", keyword: "EasyCard", matchType: "contains", priority: 10 },
  { categoryName: "Mass Transit", keyword: "臺鐵", matchType: "contains", priority: 10 },
  { categoryName: "Mass Transit", keyword: "台鐵", matchType: "contains", priority: 10 },
  { categoryName: "Mass Transit", keyword: "高鐵", matchType: "contains", priority: 10 },
  { categoryName: "Mass Transit", keyword: "HSR", matchType: "contains", priority: 10 },
  // Streaming Services
  { categoryName: "Streaming Services", keyword: "NETFLIX", matchType: "contains", priority: 10 },
  { categoryName: "Streaming Services", keyword: "Spotify", matchType: "contains", priority: 10 },
  { categoryName: "Streaming Services", keyword: "DISNEY+", matchType: "contains", priority: 10 },
  { categoryName: "Streaming Services", keyword: "Disney Plus", matchType: "contains", priority: 10 },
  { categoryName: "Streaming Services", keyword: "APPLE TV", matchType: "contains", priority: 10 },
  { categoryName: "Streaming Services", keyword: "YouTube Premium", matchType: "contains", priority: 10 },
  { categoryName: "Streaming Services", keyword: "LINE TV", matchType: "contains", priority: 10 },
  { categoryName: "Streaming Services", keyword: "愛奇藝", matchType: "contains", priority: 10 },
  // Online Shopping
  { categoryName: "Online Shopping", keyword: "蝦皮", matchType: "contains", priority: 10 },
  { categoryName: "Online Shopping", keyword: "SHOPEE", matchType: "contains", priority: 10 },
  { categoryName: "Online Shopping", keyword: "PChome", matchType: "contains", priority: 10 },
  { categoryName: "Online Shopping", keyword: "momo", matchType: "contains", priority: 10 },
  { categoryName: "Online Shopping", keyword: "博客來", matchType: "contains", priority: 10 },
  { categoryName: "Online Shopping", keyword: "yahoo購物", matchType: "contains", priority: 10 },
  { categoryName: "Online Shopping", keyword: "AMAZON", matchType: "contains", priority: 10 },
  // Electricity
  { categoryName: "Electricity", keyword: "台電", matchType: "contains", priority: 10 },
  { categoryName: "Electricity", keyword: "臺電", matchType: "contains", priority: 10 },
  { categoryName: "Electricity", keyword: "TPC", matchType: "contains", priority: 5 },
  // Internet & Mobile
  { categoryName: "Internet & Mobile", keyword: "中華電信", matchType: "contains", priority: 10 },
  { categoryName: "Internet & Mobile", keyword: "遠傳", matchType: "contains", priority: 10 },
  { categoryName: "Internet & Mobile", keyword: "台灣大哥大", matchType: "contains", priority: 10 },
  { categoryName: "Internet & Mobile", keyword: "亞太電信", matchType: "contains", priority: 10 },
  // Pharmacy
  { categoryName: "Pharmacy", keyword: "屈臣氏", matchType: "contains", priority: 10 },
  { categoryName: "Pharmacy", keyword: "WATSON", matchType: "contains", priority: 10 },
  { categoryName: "Pharmacy", keyword: "康是美", matchType: "contains", priority: 10 },
  { categoryName: "Pharmacy", keyword: "大樹藥局", matchType: "contains", priority: 10 },
  { categoryName: "Pharmacy", keyword: "大樹連鎖", matchType: "contains", priority: 10 },
  // Food Delivery — Cathay statements show Uber Eats as "優步－<restaurant>"
  { categoryName: "Food Delivery", keyword: "優步", matchType: "contains", priority: 15 },
  // Groceries — 7-Eleven Chinese name; Cathay shows "統一超商" not "7-ELEVEN"
  { categoryName: "Groceries", keyword: "統一超商", matchType: "contains", priority: 10 },
  // Events & Movies
  { categoryName: "Events & Movies", keyword: "威秀", matchType: "contains", priority: 10 },
  { categoryName: "Events & Movies", keyword: "影城", matchType: "contains", priority: 10 },
  { categoryName: "Events & Movies", keyword: "電影院", matchType: "contains", priority: 10 },
  // Shopping — dept stores and malls (maps to parent "Shopping" category)
  { categoryName: "Shopping", keyword: "百貨", matchType: "contains", priority: 5 },
  { categoryName: "Shopping", keyword: "LaLaport", matchType: "contains", priority: 10 },
  { categoryName: "Shopping", keyword: "LALAPORT", matchType: "contains", priority: 10 },
  { categoryName: "Shopping", keyword: "遠東百貨", matchType: "contains", priority: 10 },
  { categoryName: "Shopping", keyword: "SOGO", matchType: "contains", priority: 10 },
  { categoryName: "Shopping", keyword: "新光三越", matchType: "contains", priority: 10 },
  { categoryName: "Shopping", keyword: "誠品", matchType: "contains", priority: 10 },
  { categoryName: "Shopping", keyword: "卡多摩", matchType: "contains", priority: 10 },
  // Online Shopping — more specific prefix for Shopee on Cathay
  { categoryName: "Online Shopping", keyword: "樂購蝦皮", matchType: "contains", priority: 15 },
  { categoryName: "Online Shopping", keyword: "PCHOME", matchType: "contains", priority: 10 },
  // Bank Fees
  { categoryName: "Bank Fees", keyword: "國外交易手續費", matchType: "contains", priority: 10 },
  { categoryName: "Bank Fees", keyword: "年費", matchType: "contains", priority: 5 },
  // Coffee & Tea — LINE Pay at cafés: "連支＊<cafe name>"
  { categoryName: "Coffee & Tea", keyword: "咖啡", matchType: "contains", priority: 5 },
  // Restaurants
  { categoryName: "Restaurants", keyword: "鬍鬚張", matchType: "contains", priority: 10 },
  // Baby & Kids
  { categoryName: "Baby & Kids", keyword: "嬰童", matchType: "contains", priority: 15 },
  { categoryName: "Baby & Kids", keyword: "卡多摩", matchType: "contains", priority: 15 },
  { categoryName: "Baby & Kids", keyword: "奇哥", matchType: "contains", priority: 10 },
  { categoryName: "Baby & Kids", keyword: "mothercare", matchType: "contains", priority: 10 },
  { categoryName: "Baby & Kids", keyword: "嬰兒", matchType: "contains", priority: 10 },
  { categoryName: "Baby & Kids", keyword: "親子", matchType: "contains", priority: 5 },
  // Software & Subscriptions — AI tools, dev tools, SaaS
  { categoryName: "Software & Subscriptions", keyword: "ANTHROPIC", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "CLAUDE", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "OPENAI", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "ChatGPT", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "GitHub", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "Adobe", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "Notion", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "Figma", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "Zoom", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "Slack", matchType: "contains", priority: 10 },
  { categoryName: "Software & Subscriptions", keyword: "Microsoft 365", matchType: "contains", priority: 10 },
  // Online Shopping — Shopline (Taiwan e-commerce platform, shows as "商線" on statements)
  { categoryName: "Online Shopping", keyword: "商線", matchType: "contains", priority: 10 },
  { categoryName: "Online Shopping", keyword: "SHOPLINE", matchType: "contains", priority: 10 },
  // Fuel — generic gas station wording, safe to match broadly without AI
  { categoryName: "Fuel", keyword: "加油站", matchType: "contains", priority: 10 },
  { categoryName: "Fuel", keyword: "中油", matchType: "contains", priority: 10 },
  { categoryName: "Fuel", keyword: "全國加油", matchType: "contains", priority: 10 },
  { categoryName: "Fuel", keyword: "台亞", matchType: "contains", priority: 10 },
  // Medical Services
  { categoryName: "Medical Services", keyword: "醫院", matchType: "contains", priority: 10 },
  { categoryName: "Medical Services", keyword: "診所", matchType: "contains", priority: 10 },
  // Insurance — company names ending in 產物保險/人壽保險/保險股份有限公司
  { categoryName: "Insurance", keyword: "保險", matchType: "contains", priority: 5 },
  // Fitness
  { categoryName: "Fitness", keyword: "健身", matchType: "contains", priority: 10 },
  { categoryName: "Fitness", keyword: "GYM", matchType: "contains", priority: 10 },
  { categoryName: "Fitness", keyword: "World Gym", matchType: "contains", priority: 10 },
  // Water & Gas
  { categoryName: "Water & Gas", keyword: "自來水", matchType: "contains", priority: 10 },
  { categoryName: "Water & Gas", keyword: "天然氣", matchType: "contains", priority: 10 },
  // Hotels — international booking platforms and generic "hotel" wording
  { categoryName: "Hotels", keyword: "HOTEL", matchType: "contains", priority: 5 },
  { categoryName: "Hotels", keyword: "BOOKING.COM", matchType: "contains", priority: 10 },
  { categoryName: "Hotels", keyword: "AGODA", matchType: "contains", priority: 10 },
  { categoryName: "Hotels", keyword: "AIRBNB", matchType: "contains", priority: 10 },
  { categoryName: "Hotels", keyword: "TRIP.COM", matchType: "contains", priority: 10 },
  // Flights
  { categoryName: "Flights", keyword: "航空", matchType: "contains", priority: 10 },
  { categoryName: "Flights", keyword: "AIRLINES", matchType: "contains", priority: 10 },
  { categoryName: "Flights", keyword: "AIRWAYS", matchType: "contains", priority: 10 },
  // Hair & Nails
  { categoryName: "Hair & Nails", keyword: "除毛", matchType: "contains", priority: 10 },
  { categoryName: "Hair & Nails", keyword: "剪髮", matchType: "contains", priority: 10 },
  { categoryName: "Hair & Nails", keyword: "剪頭髮", matchType: "contains", priority: 10 },
  { categoryName: "Hair & Nails", keyword: "洗剪燙", matchType: "contains", priority: 10 },
  { categoryName: "Hair & Nails", keyword: "護髮", matchType: "contains", priority: 10 },
  { categoryName: "Hair & Nails", keyword: "染髮", matchType: "contains", priority: 10 },
  { categoryName: "Hair & Nails", keyword: "洗髮精", matchType: "contains", priority: 10 },
  { categoryName: "Hair & Nails", keyword: "美甲", matchType: "contains", priority: 10 },
  { categoryName: "Hair & Nails", keyword: "睫毛", matchType: "contains", priority: 10 },
  // Skincare & Cosmetics
  { categoryName: "Skincare & Cosmetics", keyword: "做臉", matchType: "contains", priority: 10 },
  { categoryName: "Skincare & Cosmetics", keyword: "化妝水", matchType: "contains", priority: 10 },
  { categoryName: "Skincare & Cosmetics", keyword: "乳液", matchType: "contains", priority: 10 },
  { categoryName: "Skincare & Cosmetics", keyword: "按摩", matchType: "contains", priority: 5 },
  { categoryName: "Skincare & Cosmetics", keyword: "SPA", matchType: "contains", priority: 5 },
  // Personal Care Essentials
  { categoryName: "Personal Care Essentials", keyword: "寶雅", matchType: "contains", priority: 10 },
  { categoryName: "Personal Care Essentials", keyword: "內褲", matchType: "contains", priority: 10 },
  { categoryName: "Personal Care Essentials", keyword: "內衣", matchType: "contains", priority: 10 },
  { categoryName: "Personal Care Essentials", keyword: "衛生棉", matchType: "contains", priority: 10 },
  { categoryName: "Personal Care Essentials", keyword: "衛生紙", matchType: "contains", priority: 5 },
  { categoryName: "Personal Care Essentials", keyword: "晚安褲", matchType: "contains", priority: 10 },
  { categoryName: "Personal Care Essentials", keyword: "隱眼", matchType: "contains", priority: 10 },
  { categoryName: "Personal Care Essentials", keyword: "月亮碟片", matchType: "contains", priority: 10 },
  // Medical Services — department-specific clinic wording without 診所/醫院 suffix
  { categoryName: "Medical Services", keyword: "耳鼻喉", matchType: "contains", priority: 10 },
  { categoryName: "Medical Services", keyword: "皮膚科", matchType: "contains", priority: 10 },
  { categoryName: "Medical Services", keyword: "牙醫", matchType: "contains", priority: 10 },
  { categoryName: "Medical Services", keyword: "口腔外科", matchType: "contains", priority: 10 },
  // Pharmacy — OTC products bought without a clinic visit
  { categoryName: "Pharmacy", keyword: "滴雞精", matchType: "contains", priority: 10 },
  { categoryName: "Pharmacy", keyword: "口腔噴劑", matchType: "contains", priority: 10 },
  // Fuel — bare "加油" (Monny-style logging, no station brand name)
  { categoryName: "Fuel", keyword: "加油", matchType: "contains", priority: 5 },
  // Mass Transit — transit card top-up
  { categoryName: "Mass Transit", keyword: "加值", matchType: "contains", priority: 5 },
  // Hotels — whole-house/villa rental booking
  { categoryName: "Hotels", keyword: "包棟", matchType: "contains", priority: 10 },
  // Events & Movies — English "Movie" wording
  { categoryName: "Events & Movies", keyword: "Movie", matchType: "contains", priority: 10 },
  // Clothing & Accessories
  { categoryName: "Clothing & Accessories", keyword: "拖鞋", matchType: "contains", priority: 5 },
];

async function main() {
  console.log("Seeding categories...");

  const categoryMap = new Map<string, number>();

  for (const cat of CATEGORIES) {
    const created = await db.category.upsert({
      where: { name: cat.name },
      update: { color: cat.color, icon: cat.icon, sortOrder: cat.sortOrder },
      create: { name: cat.name, color: cat.color, icon: cat.icon, sortOrder: cat.sortOrder },
    });
    categoryMap.set(cat.name, created.id);

    for (const child of cat.children) {
      const createdChild = await db.category.upsert({
        where: { name: child.name },
        update: { color: child.color, icon: child.icon, sortOrder: child.sortOrder, parentId: created.id },
        create: {
          name: child.name,
          color: child.color,
          icon: child.icon,
          sortOrder: child.sortOrder,
          parentId: created.id,
        },
      });
      categoryMap.set(child.name, createdChild.id);
    }
  }

  console.log(`Seeded ${categoryMap.size} categories`);

  console.log("Seeding keyword rules...");
  let ruleCount = 0;
  for (const rule of KEYWORD_RULES) {
    const categoryId = categoryMap.get(rule.categoryName);
    if (!categoryId) continue;

    const existing = await db.categoryRule.findFirst({
      where: { categoryId, keyword: rule.keyword },
    });
    if (!existing) {
      await db.categoryRule.create({
        data: {
          categoryId,
          keyword: rule.keyword,
          matchType: rule.matchType,
          priority: rule.priority,
        },
      });
      ruleCount++;
    }
  }

  console.log(`Seeded ${ruleCount} keyword rules`);
  console.log("Seed complete!");
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect());
