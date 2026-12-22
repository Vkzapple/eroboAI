import { search } from '../search'
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const page = Number(params.get('page') ?? 1)
  if (!Number.isInteger(page) || page < 1 || page > 100000 || (params.get('q') || '').length > 150)
    return Response.json({ error: 'Invalid query' }, { status: 400 })
  params.set('page', String(page))
  return Response.json(await search(params))
}
