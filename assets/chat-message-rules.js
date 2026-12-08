(() => {
  window.getChatMessageRuleError = (message) => {
    const text = String(message || "").toLowerCase();
    const hasLink = /(?:https?:\/\/|www\.)|(?:\b[a-z0-9-]+\.[a-z]{2,}(?:\/|\b))|(?:\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b)|(?:\b[a-z0-9-]+\s+(?:\(dot\)|\[dot\]|dot|period)\s+[a-z]{2,}(?:\/|\b))/i.test(text);
    if (hasLink) return "Links share karna allowed nahi hai.";

    const abusiveWords = [
      /\b(?:fuck|fucker|fucking|motherfuck(?:er|ing)?|shit|bullshit|bitch(?:es)?|asshole|arsehole|bastard|cunt|dickhead|dumbass|jackass|dipshit|douchebag|prick|twat|wanker|whore|slut)\b/i,
      /(?:^|[^a-z])(?:b[.\s_-]*c|m[.\s_-]*c|b[.\s_-]*s[.\s_-]*d[.\s_-]*k|b[.\s_-]*k[.\s_-]*l|m[.\s_-]*k[.\s_-]*c|m[.\s_-]*k[.\s_-]*l|b[.\s_-]*k[.\s_-]*c|f[.\s_-]*c[.\s_-]*k|s[.\s_-]*h[.\s_-]*t)(?:$|[^a-z])/i,
      /(?:^|[^ऀ-ॿ])(?:चूतिया|चुतिया|भोसड़ी|भोसडी|बहनचोद|मादरचोद|मदरचोद|गांड|गाँड|गांडू|रंडी|रंडवा|लंड|लौड़ा|लौड़ा|हरामी|कमीना|कमीन|कुत्ता|कुत्ती|सूअर|सुअर|छिनाल|चूत|साला|साली)(?:$|[^ऀ-ॿ])/u,
      /\b(?:bhen\s?chod|behen\s?chod|madar\s?chod|mader\s?chod|bhen\s+ke\s+lode|behen\s+ke\s+lode|maa\s+ki\s+chut|ma\s+ki\s+chut|chutiya|chutia|bhosdi\s?ke|gaand\s?u?|harami|haraami|kamina|kameena|kamine|kutt[ai]?|s[u]?ar|chh?inal|randwa|randi|saala?)\b/i,
    ];
    if (abusiveWords.some((pattern) => pattern.test(text))) return "Abusive language allowed nahi hai.";

    const spamPhrases = /\b(?:subscribe\s+my|follow\s+my|join\s+(?:my|our)\s+(?:group|channel|telegram|whatsapp)|dm\s+me\s+for|message\s+me\s+for|earn\s+(?:easy|daily|quick|free)\s+money|make\s+money\s+online|work\s+from\s+home|investment\s+opportunity|crypto\s+signals?|betting\s+tips?|promo\s+code|use\s+my\s+referral)\b/i;
    if (spamPhrases.test(text)) return "Spam ya promotion allowed nahi hai.";
    return "";
  };
})();
