const platforms = [
  ['B 站','bilibili.com','b23.tv'], ['抖音','douyin.com','iesdouyin.com'],
  ['快手','kuaishou.com','gifshow.com','chenzhongtech.com','kuaishou.cn'],
  ['小红书','xiaohongshu.com','xhslink.com'], ['微博','weibo.com','weibo.cn','t.cn'],
  ['YouTube','youtube.com','youtu.be','youtube-nocookie.com'], ['TikTok','tiktok.com'],
  ['Instagram','instagram.com','instagr.am'], ['X','x.com','twitter.com','t.co'],
  ['Facebook','facebook.com','fb.watch'], ['Vimeo','vimeo.com'], ['西瓜视频','ixigua.com'],
  ['微信视频号','channels.weixin.qq.com','weixin.qq.com']
]
function platformFor(host) {
  return platforms.find(([, ...domains])=>domains.some(d=>host===d || host.endsWith('.'+d)))?.[0] || ''
}

// Share sheets frequently include a title and an instruction after the actual URL.
export function readLink(text) {
  const clean = text.trim()
  const match = clean.match(/https?:\/\/[^\s<>"，。！？、；「」“”【】《》（）]+/i)
  let value = match?.[0] || ''
  if (!value && platformFor(clean.split('/')[0].toLowerCase()) && clean.includes('/')) {
    value = 'https://' + clean.split(/\s/)[0]
  }
  if (!value && /^BV[\da-z]{10}$/i.test(clean)) value = 'https://www.bilibili.com/video/' + clean
  if (!value || value.length > 8192 || value.includes('\\')) throw Error('请粘贴视频链接或包含链接的分享文字')
  value = value.replace(/[。，、；：！？”）】』》.,;!]+$/u, '')
  if (value.endsWith(')') && !value.includes('(')) value = value.slice(0,-1)
  let url
  try { url = new URL(value) } catch { throw Error('链接格式不正确') }
  const host = url.hostname
  const platform=platformFor(host)
  if (url.protocol==='http:' && platform) url.protocol='https:'
  if (url.protocol!=='https:' || url.username || url.password || url.port ||
      !host.includes('.') || host.endsWith('.') || /\.(?:localhost|local|internal|home|lan)$/.test(host) ||
      /^(?:0|127|10|169\.254|172\.(?:1[6-9]|2\d|3[01])|192\.168|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\./.test(host)) {
    throw Error('请使用公开的 HTTPS 视频链接')
  }
  const time = url.searchParams.get('t') || url.hash.match(/^#t=([\dhms.]+)$/i)?.[1] || ''
  let seconds = Number(time)
  if (/^(?:\d+h)?(?:\d+m)?(?:\d+s)?$/i.test(time)) {
    seconds = 0
    for (const [,n,unit] of time.toLowerCase().matchAll(/(\d+)([hms])/g)) {
      seconds += Number(n) * ({h:3600,m:60,s:1})[unit]
    }
  }
  return {url:url.href,host,platform,start:Number.isFinite(seconds) && seconds>0 ? seconds : 0}
}
