import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useIntl } from 'react-intl'
import { cn } from '@/shared/lib/utils'

import { Sheet, SheetContent } from '@/components/ui/sheet/sheet'
import { Button } from '@/components/ui/button/Button'
import { ButtonsGroup } from '@/components/ui/buttons-group/ButtonsGroup'
import { Input } from '@/components/ui/input/Input'

export interface PackageSelectItem {
    id: string
    name: string
    length: string
    width: string
    height: string
    weight: string
}

interface PackageSelectSheetProps {
    packages: PackageSelectItem[]
    value: PackageSelectItem | null
    onChange: (packageItem: PackageSelectItem) => void
    images?: Record<string, string>
}

const initialExactSize = {
    length: '',
    width: '',
    height: '',
    weight: '',
}

export function PackageSelectSheet({ packages, value, onChange, images }: PackageSelectSheetProps) {
    const [open, setOpen] = useState(false)
    const [sizeMode, setSizeMode] = useState('approximate')
    const [exactSize, setExactSize] = useState(initialExactSize)
    const { formatMessage } = useIntl()

    const sizeModeOptions = [
        { value: 'approximate', label: formatMessage({ id: 'calculator.approximateSize' }) },
        { value: 'exact', label: formatMessage({ id: 'calculator.exactSize' }) },
    ]

    const handleSelect = (packageItem: PackageSelectItem) => {
        onChange(packageItem)
        setOpen(false)
    }

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <Button
                variant="wrapper"
                onClick={() => setOpen(true)}
                className="border-input bg-background flex h-13 w-full items-center justify-between rounded-full border px-3 py-3.5"
            >
                <span className={value ? 'text-foreground' : 'text-muted-foreground'}>
                    {value?.name ?? formatMessage({ id: 'calculator.selectSize' })}
                </span>

                <ChevronDown className="text-muted-foreground size-5" />
            </Button>

            <SheetContent
                side="bottom"
                desktopSide="left"
                showCloseButton={false}
                className="rounded-t-2xl px-3.5 pt-4 lg:rounded-none"
            >
                <div className="pb-4">
                    <h2 className="mb-3 ml-2 text-2xl font-bold lg:hidden">
                        {formatMessage({ id: 'calculator.size' })}
                    </h2>

                    <ButtonsGroup
                        value={sizeMode}
                        onValueChange={setSizeMode}
                        options={sizeModeOptions}
                        className="mb-4"
                    />

                    {sizeMode === 'approximate' ? (
                        <div className="space-y-2">
                            {packages.map(packageType => (
                                <Button
                                    key={packageType.id}
                                    variant="wrapper"
                                    onClick={() => handleSelect(packageType)}
                                    className="bg-background flex h-22.5 w-full items-center justify-between rounded-xl border p-4"
                                >
                                    <div className="flex items-center gap-4">
                                        {images?.[packageType.id] && (
                                            <img src={images[packageType.id]} alt="" className="size-12 shrink-0" />
                                        )}

                                        <div className="flex flex-col items-start">
                                            <span className="mb-1 text-2xl font-bold">{packageType.name}</span>

                                            <span className="text-muted-foreground text-sm">
                                                {formatMessage(
                                                    { id: 'calculator.dimensions' },
                                                    {
                                                        length: packageType.length,
                                                        width: packageType.width,
                                                        height: packageType.height,
                                                    }
                                                )}
                                            </span>
                                        </div>
                                    </div>

                                    <span
                                        className={cn(
                                            'size-3 shrink-0 rounded-full border',
                                            packageType.id === value?.id && 'bg-black'
                                        )}
                                    />
                                </Button>
                            ))}
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <Input
                                inputSize="large"
                                label={formatMessage({ id: 'calculator.length' })}
                                placeholder={formatMessage({ id: 'calculator.centimeters' })}
                                type="number"
                                value={exactSize.length}
                                onChange={event => setExactSize(prev => ({ ...prev, length: event.target.value }))}
                            />
                            <Input
                                inputSize="large"
                                label={formatMessage({ id: 'calculator.width' })}
                                placeholder={formatMessage({ id: 'calculator.centimeters' })}
                                type="number"
                                value={exactSize.width}
                                onChange={event => setExactSize(prev => ({ ...prev, width: event.target.value }))}
                            />
                            <Input
                                inputSize="large"
                                label={formatMessage({ id: 'calculator.height' })}
                                placeholder={formatMessage({ id: 'calculator.centimeters' })}
                                type="number"
                                value={exactSize.height}
                                onChange={event => setExactSize(prev => ({ ...prev, height: event.target.value }))}
                            />
                            <Input
                                inputSize="large"
                                label={formatMessage({ id: 'calculator.weight' })}
                                placeholder={formatMessage({ id: 'calculator.kilograms' })}
                                type="number"
                                value={exactSize.weight}
                                onChange={event => setExactSize(prev => ({ ...prev, weight: event.target.value }))}
                            />
                        </div>
                    )}
                </div>
            </SheetContent>
        </Sheet>
    )
}
