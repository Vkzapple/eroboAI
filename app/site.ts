export const origin = 'https://research.erobo.site'
export const developer = { name: 'Evelly Khanzania Putri', url: 'https://evekz.pages.dev/' }
export const topics = ['Artificial intelligence', 'Science', 'Mathematics', 'Robotics']
export const topicPath = (topic: string) => '/?' + new URLSearchParams({ q: topic }).toString()
