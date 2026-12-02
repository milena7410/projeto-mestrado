import { useEffect, useRef } from 'react'
import JsBarcode from 'jsbarcode'

export function Barcode({ value, height = 48 }: { value: string; height?: number }) {
  const ref = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (ref.current) JsBarcode(ref.current, value, { format: 'CODE128', height, width: 2.2, fontSize: 12, margin: 4, displayValue: true, font: 'ui-monospace' })
  }, [value, height])
  return <svg ref={ref} style={{ maxWidth: '100%', height: 'auto' }} />
}
