import { describe, expect, it } from 'vitest'
import { validateExternalHttpsUrl } from './url'

describe('validateExternalHttpsUrl', () => {
  it('accepts public HTTPS URLs', () => {
    expect(validateExternalHttpsUrl('https://api.example.com/v1')).toBeNull()
  })

  it('rejects non-HTTPS and local network targets', () => {
    expect(validateExternalHttpsUrl('http://api.example.com/v1')).toBe('外部接口必须使用 HTTPS')
    expect(validateExternalHttpsUrl('https://localhost:3000/api')).toBe('外部接口不能指向本机或私有网络')
    expect(validateExternalHttpsUrl('https://127.0.0.1/api')).toBe('外部接口不能指向本机或私有网络')
    expect(validateExternalHttpsUrl('https://192.168.1.10/api')).toBe('外部接口不能指向本机或私有网络')
    expect(validateExternalHttpsUrl('https://169.254.169.254/latest/meta-data')).toBe(
      '外部接口不能指向本机或私有网络'
    )
  })

  it('rejects credentials embedded in URLs', () => {
    expect(validateExternalHttpsUrl('https://user:pass@example.com/v1')).toBe('外部接口地址不能包含用户名或密码')
  })
})
