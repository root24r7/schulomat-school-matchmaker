import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { languageOptions, type Language, type Translator } from "@/lib/schulomat/i18n";

/** Always-visible language buttons; each label stays in its own language so it is recognisable. */
export function LanguagePicker({ language, onChange, t }: { language: Language; onChange: (language: Language) => void; t: Translator }) {
  return (
    <div className="language-bar no-print" role="group" aria-label={t("Sprache wählen")}>
      <span className="flex items-center gap-2 text-sm font-semibold">
        <Languages size={18} className="text-primary" aria-hidden />
        Sprache · Language
      </span>
      <div className="flex flex-wrap gap-2">
        {languageOptions.map((option) => (
          <Button
            key={option.id}
            size="sm"
            variant={language === option.id ? "default" : "outline"}
            aria-pressed={language === option.id}
            lang={option.id}
            onClick={() => onChange(option.id)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
