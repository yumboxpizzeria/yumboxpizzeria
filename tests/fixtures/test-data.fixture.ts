export const MOCK_MENU = {
  categories: [
    { id: "cat-pizza", name: "Pizza", slug: "pizza", sort_order: 1 },
    { id: "cat-burgers", name: "Burgers", slug: "burgers", sort_order: 2 },
    { id: "cat-sides", name: "Sides", slug: "sides", sort_order: 3 },
    { id: "cat-drinks", name: "Drinks", slug: "drinks", sort_order: 4 },
  ],
  products: [
    {
      id: "prod-fajita",
      category_id: "cat-pizza",
      name: "Chicken Fajita Pizza",
      slug: "chicken-fajita-pizza",
      description: "Tender marinated chicken, bell peppers, onions and mozzarella.",
      image_url: null,
      base_price: null,
      variants: [
        { id: "var-s", name: "Small", price: 550, sort_order: 1 },
        { id: "var-m", name: "Medium", price: 1050, sort_order: 2 },
        { id: "var-l", name: "Large", price: 1550, sort_order: 3 },
        { id: "var-xl", name: "Extra Large", price: 1999, sort_order: 4 },
      ],
      modifiers: [
        {
          id: "mod-cheese",
          name: "Cheese Options",
          required: false,
          min_selection: 0,
          max_selection: 2,
          options: [
            { id: "opt-extra-cheese", name: "Extra Cheese", price: 150 },
            { id: "opt-cheese-crust", name: "Stuffed Crust", price: 250 },
          ],
        },
      ],
    },
    {
      id: "prod-zinger",
      category_id: "cat-burgers",
      name: "Zinger Burger",
      slug: "zinger-burger",
      description: "Crispy fried chicken breast with special mayo in a toasted bun.",
      image_url: null,
      base_price: 399,
      variants: [],
      modifiers: [],
    },
    {
      id: "prod-fries",
      category_id: "cat-sides",
      name: "Crispy French Fries",
      slug: "crispy-fries",
      description: "Golden crispy potato fries with seasoning.",
      image_url: null,
      base_price: 250,
      variants: [],
      modifiers: [],
    },
  ],
};

export const MOCK_DEALS = [
  {
    id: "deal-wow-1",
    name: "WOW DEAL 1",
    slug: "deal-1",
    description: "Small Pizza + 4pc Hot Wings + 1.5L Drink",
    price: 799,
    image_url: null,
  },
  {
    id: "deal-wow-2",
    name: "WOW DEAL 2",
    slug: "deal-2",
    description: "1 MEDIUM PIZZA, 4 PIECE BIHARI ROLL, REG FRIES & 1LTR DRINK",
    price: 1499,
    image_url: null,
  },
];

export const MOCK_ORDER_CONFIRMATION = {
  order_number: "YB-1042",
  total: 1700,
  subtotal: 1550,
  delivery_fee: 150,
};

export const MOCK_REPORT_DATA = {
  revenue: 45200,
  orders_count: 28,
  average_order_value: 1614,
  cash_collected: 32000,
  online_collected: 13200,
  expenses_total: 6500,
  net_revenue: 38700,
  sales_by_category: [
    { name: "Pizza", total: 31000 },
    { name: "Deals", total: 9500 },
    { name: "Burgers", total: 3200 },
    { name: "Sides & Drinks", total: 1500 },
  ],
  payments_by_method: [
    { method: "cash", total: 32000 },
    { method: "jazzcash", total: 8200 },
    { method: "easypaisa", total: 5000 },
  ],
};
