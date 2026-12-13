import { useEffect, useState } from 'react'
import { toString } from 'qrcode'

export function EnrollmentQr({ uri }: { uri: string }) {
  const [svg, setSvg] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    setSvg('')
    setFailed(false)
    void toString(uri, { type: 'svg', errorCorrectionLevel: 'M', margin: 2, width: 264 })
      .then((value) => {
        if (active) setSvg(value)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [uri])
  if (failed) return null
  if (!svg) return <p role="status">Preparing QR code…</p>
  return (
    <div
      className="enrollmentQr"
      role="img"
      aria-label="Authenticator enrollment QR code"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
