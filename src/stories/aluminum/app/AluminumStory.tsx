import { usePageMetadata } from '../../../app/metadata'
import { CellStory } from '../display/CellStory'
import { useTranslation } from '../i18n/locale'

export default function AluminumStory() {
  const { t } = useTranslation()
  usePageMetadata(t('Inside the Cell — From grain to metal'), t('Inside the Cell — a guided journey from a grain of alumina to aluminium.'))
  return <CellStory />
}
