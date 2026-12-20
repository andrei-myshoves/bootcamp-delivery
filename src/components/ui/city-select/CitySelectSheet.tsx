import { Sheet, SheetContent, SheetHeader, SheetClose, SheetTitle } from '@/components/ui/sheet/sheet'
import { Button, buttonVariants } from '@/components/ui/button/Button'
import { X, ChevronRight } from 'lucide-react'
import type { DeliveryPoint, PopularCity } from '@/store/DeliveryCalculatorStore/DeliveryCalculatorStore'
import { CitySelectTrigger } from './CitySelectTrigger'
import { useState } from 'react'
import { cn } from '@/shared/lib/utils'

interface CitySelectSheetProps {
    sheetTitle: string
    placeholder: string
    closeLabel: string
    cities: DeliveryPoint[]
    popularCities: PopularCity[]
    value: DeliveryPoint | null
    onChange?: (city: DeliveryPoint) => void
}

export function CitySelectSheet({
    sheetTitle,
    placeholder,
    closeLabel,
    cities,
    popularCities,
    value,
    onChange,
}: CitySelectSheetProps) {
    const [open, setOpen] = useState(false)
    const handleSelect = (city: DeliveryPoint) => {
        onChange?.(city)
        setOpen(false)
    }

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <CitySelectTrigger
                value={value?.name}
                placeholder={placeholder}
                selected={!!value}
                onClick={() => setOpen(true)}
            />

            {popularCities.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1">
                    {popularCities.map(({ name, city }) =>
                        city ? (
                            <Button
                                key={city.id}
                                variant="wrapper"
                                onClick={() => handleSelect(city)}
                                className="text-muted-foreground bg-transparent px-0 text-base underline"
                            >
                                {name}
                            </Button>
                        ) : (
                            <span
                                key={name}
                                aria-hidden
                                className={cn(
                                    buttonVariants({ variant: 'wrapper' }),
                                    'text-muted-foreground bg-transparent px-0 text-base underline',
                                    'invisible'
                                )}
                            >
                                {name}
                            </span>
                        )
                    )}
                </div>
            )}

            <SheetContent
                side="bottom"
                desktopSide="left"
                showCloseButton={false}
                className="rounded-t-2xl lg:max-w-sm lg:rounded-none"
            >
                <SheetHeader className="flex flex-row items-center gap-4 border-b px-6 py-5">
                    <SheetClose asChild>
                        <Button
                            variant="wrapper"
                            aria-label={closeLabel}
                            className="hover:bg-accent rounded-md bg-transparent p-1"
                        >
                            <X className="size-6" />
                        </Button>
                    </SheetClose>

                    <SheetTitle className="text-2xl font-bold">{sheetTitle}</SheetTitle>
                </SheetHeader>

                <div className="mb-4 max-h-[60vh] space-y-1 overflow-y-auto px-6">
                    {cities.map(city => (
                        <Button
                            key={city.id}
                            variant="wrapper"
                            onClick={() => handleSelect(city)}
                            className={cn(
                                'flex w-full items-center justify-between bg-transparent px-4 py-4 transition',
                                city.id === value?.id ? 'bg-accent' : 'hover:bg-accent/50'
                            )}
                        >
                            <span className="text-base">{city.name}</span>

                            <ChevronRight className="text-muted-foreground size-5" />
                        </Button>
                    ))}
                </div>
            </SheetContent>
        </Sheet>
    )
}
