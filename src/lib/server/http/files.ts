import { UploadFile } from '../actions/upload-file'
import { download, fileName, fileType, maxBytes } from '../files'
import { HttpError, type ApiRequest } from '../http'

export async function upload({ request, url, env, agentId }: ApiRequest) {
  const name = fileName.safeParse(url.searchParams.get('name'))
  if (!name.success || url.searchParams.size !== 1) {
    throw new HttpError(400, 'Expected one valid file name.')
  }
  const mime = request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase()
  const type = fileType.safeParse(mime)
  if (!type.success) throw new HttpError(415, 'Unsupported file type.')

  const bytes = await readUpload(request)
  const receipt = await new UploadFile(agentId, name.data, type.data, bytes).run(env)

  return Response.json(receipt, { status: 201 })
}

export function getFile({ params, env, agentId }: ApiRequest) {
  return download(env, params.id, agentId)
}

async function readUpload(request: Request) {
  if (Number(request.headers.get('Content-Length')) > maxBytes) {
    throw new HttpError(413, 'File exceeds 1 MiB.')
  }
  if (!request.body) return new Uint8Array()

  const bytes = new Uint8Array(maxBytes)
  let size = 0
  for await (const chunk of request.body) {
    if (size + chunk.byteLength > maxBytes) throw new HttpError(413, 'File exceeds 1 MiB.')
    bytes.set(chunk, size)
    size += chunk.byteLength
  }

  return bytes.subarray(0, size)
}
