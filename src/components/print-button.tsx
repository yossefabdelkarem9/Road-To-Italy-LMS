'use client'
import { Printer } from 'lucide-react'
export const PrintButton = ({ label }: { label: string }) => <button type="button" className="btn btn-line" onClick={() => window.print()}><Printer aria-hidden className="size-4.5" />{label}</button>
