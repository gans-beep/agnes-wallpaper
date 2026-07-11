import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

function isPrivateAddress(address: string): boolean {
  const normalized = address.toLowerCase().replace(/^::ffff:/, '')
  if (isIP(normalized) === 4) {
    const [a, b] = normalized.split('.').map(Number)
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    )
  }
  if (isIP(normalized) === 6) {
    return (
      normalized === '::' ||
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      /^fe[89ab]/.test(normalized)
    )
  }
  return false
}

export function validateExternalHttpsUrl(raw: string): string | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return '外部接口地址无效'
  }
  if (url.protocol !== 'https:') return '外部接口必须使用 HTTPS'
  if (url.username || url.password) return '外部接口地址不能包含用户名或密码'

  const hostname = url.hostname.toLowerCase()
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    isPrivateAddress(hostname)
  ) {
    return '外部接口不能指向本机或私有网络'
  }
  return null
}

export async function assertExternalHttpsUrl(raw: string): Promise<URL> {
  const issue = validateExternalHttpsUrl(raw)
  if (issue) throw new Error(issue)
  const url = new URL(raw)
  const addresses = await lookup(url.hostname, { all: true })
  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new Error('外部接口不能解析到本机或私有网络')
  }
  return url
}
