import { origin, topics, topicPath } from './site'
export default function sitemap() {
  return ['/', '/?view=ideas', ...topics.map(topicPath)].map((path) => ({ url: origin + path }))
}
