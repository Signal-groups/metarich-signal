// 전략 게시판 이미지: 비공개 저장소(team-assets)에 두고, 글에는 경로만 저장한다.
import { supabase } from './supabase'

const BUCKET = 'team-assets'
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }
const signed = new Map<string, string>()

/** 저장소 경로인지 (예전 글의 data:·http 주소가 아닌지) */
const isPath = (image: string) => !/^(data:|https?:)/.test(image)

/** 화면에 쓸 주소. 경로는 signImages로 먼저 서명해 둔다. */
export const imageSrc = (image: string) => (isPath(image) ? signed.get(image) : image)

/** 비공개 이미지를 하루 동안 볼 수 있는 주소로 바꿔 둔다. */
export async function signImages(images: string[]) {
  const paths = [...new Set(images.filter(isPath))]
  if (!paths.length) return
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 60 * 60 * 24)
  if (error) throw error
  data.forEach((item) => { if (item.path && item.signedUrl) signed.set(item.path, item.signedUrl) })
}

export async function uploadImage(file: Blob): Promise<string> {
  const ext = EXT[file.type]
  if (!ext) throw new Error('JPG, PNG, WEBP, GIF 이미지만 올릴 수 있습니다.')
  if (file.size > 10 * 1024 * 1024) throw new Error('이미지는 한 장에 10MB까지 올릴 수 있습니다.')
  const path = `strategy/${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type })
  if (error) throw error
  await signImages([path])
  return path
}

/** 글 안에 통째로 들어 있던 이미지를 저장소로 옮긴 새 글 목록. 옮길 것이 없으면 null */
export async function moveEmbeddedImages<T extends { images?: string[] }>(posts: T[]): Promise<T[] | null> {
  if (!posts.some((post) => post.images?.some((image) => image.startsWith('data:')))) return null
  return Promise.all(posts.map(async (post) => post.images
    ? { ...post, images: await Promise.all(post.images.map(async (image) => image.startsWith('data:') ? uploadImage(await (await fetch(image)).blob()) : image)) }
    : post))
}

export async function removeImages(images: string[] = []) {
  const paths = images.filter(isPath)
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths)
}
