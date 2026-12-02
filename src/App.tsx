import { AppShell, Container, Group, SegmentedControl, Title } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { setLanguage } from './i18n'
import { ScannerScreen } from './components/ScannerScreen'

export default function App() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language?.startsWith('ru') ? 'ru' : 'en'

  return (
    <AppShell header={{ height: 60 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Title order={3}>{t('app.name')}</Title>
          <SegmentedControl
            size="xs"
            value={lang}
            onChange={(value) => setLanguage(value as 'ru' | 'en')}
            data={[
              { label: 'RU', value: 'ru' },
              { label: 'EN', value: 'en' }
            ]}
            aria-label={t('app.language')}
          />
        </Group>
      </AppShell.Header>
      <AppShell.Main>
        <Container size="xl" py="md">
          <ScannerScreen />
        </Container>
      </AppShell.Main>
    </AppShell>
  )
}
