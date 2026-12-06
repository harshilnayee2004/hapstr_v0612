import { useState } from "react";
import { Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function SearchBar({ onSearch, isAnalyzing }) {
  const [query, setQuery] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (query.trim() && !isAnalyzing) {
      onSearch(query.trim());
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 w-full max-w-2xl">
      <div className="relative flex-1">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Enter address, ZIP code, or city..."
          className="pl-10 h-12 bg-secondary border-border/50 text-foreground placeholder:text-muted-foreground text-sm rounded-xl"
          disabled={isAnalyzing}
        />
      </div>
      <Button
        type="submit"
        disabled={!query.trim() || isAnalyzing}
        className="h-12 px-6 rounded-xl font-semibold"
      >
        {isAnalyzing ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Analyzing...
          </>
        ) : (
          "Analyze Intent"
        )}
      </Button>
    </form>
  );
}