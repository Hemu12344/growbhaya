import {journeys} from '../../v2/paths.mjs'
import {
  BookOpen, Building2, CalendarCheck, ChartNoAxesCombined, CircleHelp,
  Globe2, LayoutTemplate, Megaphone, MessageCircle, MousePointerClick,
  Search, ShoppingBag, Store, UsersRound,
} from 'lucide-react'

export const products = [
  {
    path: '/products/website-builder', name: 'Website builder', icon: LayoutTemplate,
    summary: 'Publish a site and take enquiries',
    title: 'Give customers a place to find you.',
    intro: 'Turn your business details into a mobile website with opening hours, services and a clear way to get in touch.',
    view: 'Website', action: '/dashboard/presence',
    steps: [
      ['Start with your business', 'Add your location, opening hours and what you offer. Choose a short address you can share.'],
      ['Make the first visit count', 'Choose a design, write a headline and preview the page on mobile. Paid plans unlock premium layouts.'],
      ['Turn visits into enquiries', 'Publish your page and check visits and enquiries. Growth and higher plans also support galleries and booking requests.'],
    ],
  },
  {
    path: '/products/online-store', name: 'Online store', icon: ShoppingBag,
    summary: 'Manage products, stock and orders',
    title: 'From first product to first order.',
    intro: 'Build a catalogue, set prices in rupees and follow each order through fulfilment. Store tools are available on Growth and higher plans.',
    view: 'Store', action: '/dashboard/presence',
    steps: [
      ['List your products', 'Add photos, categories and prices. Give each pack size or colour a separate SKU so stock stays accurate.'],
      ['Set delivery rules', 'Choose the PIN codes you serve, set a fee and decide when an order qualifies for free delivery.'],
      ['Track each order', 'Confirm incoming orders, update delivery progress and handle returns. Review the inventory history for each adjustment.'],
    ],
  },
  {
    path: '/products/seo', name: 'SEO tools', icon: Search,
    summary: 'Audit pages and track rankings',
    title: 'Find the pages customers miss.',
    intro: 'See where your website appears on Google and Bing, then check the pages behind those results.',
    view: 'Search', action: '/dashboard/seo',
    steps: [
      ['Choose a search phrase', 'Use a service and city that matter to you. Compare the first ten organic positions on Google and Bing with a connected search provider or enter results manually.'],
      ['Inspect your site', 'Run a website audit to spot missing titles, weak descriptions and technical issues that affect discovery.'],
      ['Measure the change', 'Update one page and repeat the same search. Record the result alongside the edit so you can compare over time.'],
    ],
  },
  {
    path: '/products/ai-visibility', name: 'AI visibility', icon: Globe2,
    summary: 'Track mentions and competitors',
    title: 'See who AI recommends.',
    intro: 'Explore how AI assistants answer questions about your industry, which brands they mention and what sources they cite.',
    view: 'AI visibility', action: '/dashboard/geo',
    steps: [
      ['Ask a local question', 'Try the words your customers use in English, Hindi or Hinglish. Choose from the providers available in your workspace.'],
      ['Read the evidence', 'Open the underlying responses. Look for your name, competing businesses and any links the provider supplied.'],
      ['Close an information gap', 'Add clear answers to your site and repeat the scan to check whether the pattern changes.'],
    ],
  },
  {
    path: '/products/crm', name: 'Lead management', icon: UsersRound,
    summary: 'Organise enquiries and follow-ups',
    title: 'Keep the next conversation in sight.',
    intro: 'Capture enquiries from your website and give each opportunity a stage, a note and a next step.',
    view: 'Leads', action: '/dashboard/leads',
    steps: [
      ['Collect enquiries', 'Review the contact details and message a visitor submitted on your website. Add leads from other sources by hand.'],
      ['Plan follow-ups', 'Keep notes from the last conversation, update the stage and schedule a date to reconnect.'],
      ['Review the pipeline', 'Check which customers are waiting and which opportunities have turned into sales.'],
    ],
  },
  {
    path: '/products/marketing', name: 'Marketing', icon: Megaphone,
    summary: 'Plan campaigns and measure sales',
    title: 'Know which offers bring people back.',
    intro: 'Create campaign copy, prepare a WhatsApp promotion and keep track of the enquiries and sales it generates.',
    view: 'Marketing', action: '/dashboard/marketing',
    steps: [
      ['Pick a specific offer', 'Choose a product, an audience and a reason to act. Create a campaign around one measurable goal.'],
      ['Review before sharing', 'Edit the caption and contact details. Share the approved offer with customers who want updates.'],
      ['Record the outcome', 'Log spend, enquiries and sales. Compare outcomes before running the offer again.'],
    ],
  },
]

export const solutions = [
  {
    path: '/solutions/retail', name: 'Retail & grocery', icon: Store,
    summary: 'Take your local shop online', title: 'Sell beyond your shop counter.',
    intro: 'Give regulars a link to your catalogue, keep stock by pack size and fulfil orders from nearby PIN codes.',
    links: ['online-store', 'marketing', 'crm'],
    example: 'A kirana store can list 1 kg and 5 kg packs separately, set free delivery above ₹500 and share a weekend offer with regular buyers.',
  },
  {
    path: '/solutions/services', name: 'Local services', icon: CalendarCheck,
    summary: 'Turn searches into appointments', title: 'Make it easy to request a booking.',
    intro: 'Show customers where you work, what you charge and how to request a visit. Keep the follow-up with the enquiry.',
    links: ['website-builder', 'seo', 'crm'],
    example: 'A salon can publish a bridal package, check how it appears for local searches and call back a customer to confirm a date.',
  },
  {
    path: '/solutions/brands', name: 'Growing brands', icon: ChartNoAxesCombined,
    summary: 'Connect discovery with sales', title: 'Learn how buyers discover your brand.',
    intro: 'Look at the questions customers ask, improve your product pages and measure how visitors respond to an offer.',
    links: ['ai-visibility', 'online-store', 'marketing'],
    example: 'A pottery brand can check whether it appears in gifting recommendations, add missing shipping details and track its festive campaign.',
  },
  {
    path: '/solutions/agencies', name: 'Agencies', icon: Building2,
    summary: 'Manage client work and reports', title: 'Give every client a clear next step.',
    intro: 'Organise businesses by workspace, invite teammates with the right roles and use reports to explain what changed.',
    links: ['seo', 'ai-visibility', 'marketing'],
    example: 'An agency can review a client’s local rankings, compare AI mentions with competitors and share the next page to improve. The Max plan includes a portfolio view.',
  },
]

export const resources = [
  {path:'/demo', name:'Product tour', icon:MousePointerClick, summary:'Try the interactive workspace'},
  {path:'/guides', name:'Business guides', icon:BookOpen, summary:'Follow practical startup guides'},
  {path:'/faq', name:'Common questions', icon:CircleHelp, summary:'Get answers about Growbhaya'},
]

export const guides = [
  {
    path: '/guides/first-order', name:'Prepare your store for its first order', icon:ShoppingBag,
    summary:'Test your catalogue, fees and inventory before sharing your store.', links:['online-store'],
    steps:[
      ['Create a small catalogue', 'Start with three popular items. Give each size its own SKU, price and stock count. On a phone, check that the product photo and size are visible before adding it to the cart.'],
      ['Check the delivery boundary', 'Choose one nearby PIN code and one outside your zone. Test both. If you offer free delivery over ₹500, compare carts worth ₹499 and ₹500.'],
      ['Rehearse fulfilment', 'Use a test store and a manual order. Save the order reference, check the stock change and follow the tracking page. Cancel the test order and check the inventory history before sharing the link.'],
    ],
  },
  {
    path:'/guides/local-search', name:'Check your local search presence', icon:Search,
    summary:'Compare what customers see on search engines and in AI answers.', links:['seo','ai-visibility'],
    steps:[
      ['Write down a real question', 'Choose a customer question with a location, such as “Which gyms in Mathura open before 6 am?” Keep the words and location consistent when comparing results.'],
      ['Separate rankings from recommendations', 'Record the position of your website in organic results. Separately count how often AI answers name your business. Open the sources when available and check the stated opening times.'],
      ['Publish one correction', 'Add opening hours by day to your location page. Update any inconsistent public listings. Run the same checks again next week and compare the evidence.'],
    ],
  },
  {
    path:'/guides/follow-ups', name:'Build a follow-up routine', icon:MessageCircle,
    summary:'Give every new lead a clear action and a date.', links:['crm'],
    steps:[
      ['Record the request', 'Keep the customer’s own description of what they need. Add the source of the enquiry, any deadline and their preferred way to be contacted.'],
      ['Agree on the next step', 'After a call, record the quote or information you promised. Set a follow-up date based on the customer’s timing and confirm permission before sending marketing messages.'],
      ['Close the loop', 'Review overdue conversations each morning. Update won or lost opportunities and look at which sources produced actual customers at the end of the week.'],
    ],
  },
]

export const pageList = [
  {path:'/', name:'Growbhaya'}, {path:'/products', name:'Products'},
  {path:'/solutions', name:'Solutions'}, {path:'/pricing', name:'Pricing'},
  ...products, ...solutions, ...resources, ...guides, ...journeys,
]
