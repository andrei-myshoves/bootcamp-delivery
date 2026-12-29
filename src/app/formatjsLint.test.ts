import { ESLint } from 'eslint'
import { describe, expect, it } from 'vitest'

declare const __PROJECT_ROOT__: string

const eslint = new ESLint({ cwd: __PROJECT_ROOT__ })

const literalReports = async (code: string, filePath = 'src/components/LintSample.tsx'): Promise<number> => {
    const [result] = await eslint.lintText(code, { filePath })

    expect(result.fatalErrorCount).toBe(0)

    return result.messages.filter(message => message.ruleId === 'formatjs/no-literal-string-in-jsx').length
}

const component = (jsx: string) => `export const LintSample = () => ${jsx}\n`

describe('formatjs/no-literal-string-in-jsx', () => {
    it('reports a bare string and a literal aria-label as errors, so the lint run fails', async () => {
        const [result] = await eslint.lintText(component('<button aria-label="Назад">Далее</button>'), {
            filePath: 'src/components/LintSample.tsx',
        })
        const literalMessages = result.messages.filter(
            message => message.ruleId === 'formatjs/no-literal-string-in-jsx'
        )

        expect(literalMessages.map(message => message.severity)).toEqual([2, 2])
        expect(result.errorCount).toBe(2)
    })

    it.each([
        ['<h1>Заголовок</h1>', 1],
        ['<button aria-label="Назад" />', 1],
        ['<img src="" alt="Баннер" />', 1],
        ['<Input label="Фамилия" placeholder="Иванов" />', 2],
        ['<Card title="Заказ" subtitle="Подзаголовок" description="Описание" />', 3],
        ['<Section heading="Раздел" caption="Подпись" tooltip="Подсказка" />', 3],
        ['<Notice text="Текст" message="Сообщение" />', 2],
        ['<Field errorText="Ошибка" helperText="Подсказка" successMessage="Готово" />', 3],
        ['<Sheet sheetTitle="Город" closeLabel="Закрыть" triggerLabel="Что это" />', 3],
        ['<div role="slider" aria-valuetext="Пять" aria-roledescription="Ползунок" />', 2],
        ['<Input label={isEmpty ? "Пусто" : value} />', 1],
    ])('reports user text in %s', async (jsx, reports) => {
        await expect(literalReports(component(jsx))).resolves.toBe(reports)
    })

    it.each([
        '<Button variant="wrapper" size="icon" className="ml-4" type="button" />',
        '<ButtonsGroup value="approximate" onValueChange={() => {}} />',
        '<Input defaultValue="12" inputMode="numeric" autoComplete="tel" name="phone" />',
        '<AppLink to="/profile" data-testid="profile-link" />',
        '<SheetContent side="bottom" desktopSide="left" />',
        '<img src="" alt="" />',
    ])('accepts technical values in %s', async jsx => {
        await expect(literalReports(component(jsx))).resolves.toBe(0)
    })

    it('accepts texts that come from the dictionary', async () => {
        const code = `import { FormattedMessage, useIntl } from 'react-intl'

export const LintSample = () => {
    const { formatMessage } = useIntl()

    return (
        <Field label={formatMessage({ id: 'person.lastName' })} errorText={formatMessage({ id: 'person.fillLastName' })}>
            <FormattedMessage id="common.back" />
        </Field>
    )
}
`

        await expect(literalReports(code)).resolves.toBe(0)
    })

    it('does not check fixtures in tests and stories', async () => {
        const jsx = component('<Button>Click me</Button>')

        await expect(literalReports(jsx, 'src/components/LintSample.test.tsx')).resolves.toBe(0)
        await expect(literalReports(jsx, 'src/components/LintSample.stories.tsx')).resolves.toBe(0)
    })

    it('does not see strings inside arrays of objects, so such options need review', async () => {
        await expect(
            literalReports(component('<ButtonsGroup options={[{ value: "a", label: "Примерные" }]} />'))
        ).resolves.toBe(0)
    })
})
