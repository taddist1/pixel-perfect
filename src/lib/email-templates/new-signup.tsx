import React from 'react'
import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props {
  name?: string
  contact?: string
  method?: 'email' | 'phone' | 'google'
  createdAt?: string
}

const METHODS: Record<string, string> = { email: 'البريد الإلكتروني', phone: 'رقم الهاتف', google: 'حساب Google' }

function formatDate(value?: string) {
  const date = value ? new Date(value) : null
  if (!date || Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('ar-MA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Casablanca' }).format(date)
}

const NewSignupEmail = ({ name, contact, method, createdAt }: Props) => {
  const when = formatDate(createdAt)
  return (
    <Html lang="ar" dir="rtl">
      <Head />
      <Preview>تسجيل جديد في قهوتي{name ? `: ${name}` : ''}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Text style={brand}>قهوتي</Text>
          <Heading style={heading}>تسجيل جديد في المنصة ☕</Heading>
          <Text style={text}>انضم شخص جديد إلى قهوتي. هذه معلوماته:</Text>
          <Section style={card}>
            <Text style={row}><strong>الاسم:</strong> {name || 'لم يُذكر'}</Text>
            <Text style={row}><strong>طريقة التسجيل:</strong> {METHODS[method ?? ''] ?? 'غير معروفة'}</Text>
            {contact ? <Text style={row}><strong>وسيلة الاتصال:</strong> <span dir="ltr">{contact}</span></Text> : null}
            {when ? <Text style={row}><strong>التاريخ:</strong> {when}</Text> : null}
          </Section>
          <Button href="https://kahwaty.online/admin" style={button}>فتح لوحة الإدارة</Button>
          <Hr style={hr} />
          <Text style={footer}>تصلك هذه الرسالة تلقائياً مع كل تسجيل جديد في kahwaty.online.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: NewSignupEmail,
  subject: (data: Record<string, any>) => (data['name'] ? `تسجيل جديد في قهوتي: ${data['name']}` : 'تسجيل جديد في قهوتي'),
  displayName: 'تنبيه تسجيل جديد',
  to: 'kahwaty.online@gmail.com',
  previewData: { name: 'أمين العلوي', contact: '+212612345678', method: 'phone', createdAt: '2026-12-04T10:00:00Z' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Tahoma, Arial, sans-serif' }
const container = { padding: '24px 25px', maxWidth: '520px' }
const brand = { fontSize: '18px', fontWeight: 700, color: '#6b3f1d', margin: '0 0 12px' }
const heading = { fontSize: '22px', color: '#2b1a0e', margin: '0 0 12px' }
const text = { fontSize: '15px', color: '#4a3a2e', lineHeight: '1.7', margin: '0 0 16px' }
const card = { backgroundColor: '#faf4ec', borderRadius: '12px', padding: '8px 18px', margin: '0 0 20px' }
const row = { fontSize: '15px', color: '#2b1a0e', lineHeight: '1.7', margin: '8px 0' }
const button = { backgroundColor: '#6b3f1d', color: '#ffffff', borderRadius: '10px', padding: '12px 22px', fontSize: '15px', textDecoration: 'none' }
const hr = { borderColor: '#eadfce', margin: '24px 0 12px' }
const footer = { fontSize: '12px', color: '#8a7868', margin: 0 }
