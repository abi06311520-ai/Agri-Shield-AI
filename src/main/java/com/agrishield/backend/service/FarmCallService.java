package com.agrishield.backend.service;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Map;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.agrishield.backend.dto.AnomalyRequest;
import com.agrishield.backend.dto.FarmerProfile;
import com.twilio.Twilio;
import com.twilio.rest.api.v2010.account.Call;
import com.twilio.type.PhoneNumber;
import com.twilio.type.Twiml;

@Service
public class FarmCallService {

    private static final Map<String, LanguageConfig> LANGUAGES = Map.of(
            "Tamil", new LanguageConfig("ta-IN", "Google.ta-IN-Standard-A",
                    "நீர்ப்பாசனத்தை பாதுகாப்பிற்காக நிறுத்தவா? உறுதிப்படுத்த ஒன்று அழுத்தவும் அல்லது ஆம் என்று சொல்லுங்கள். வேண்டாம் என்றால் இரண்டு அழுத்தவும் அல்லது இல்லை என்று சொல்லுங்கள்."),
            "English", new LanguageConfig("en-IN", "Google.en-IN-Standard-A",
                    "Would you like me to switch irrigation off for safety? Press 1 or say yes to confirm. Press 2 or say no to decline."),
            "Hindi", new LanguageConfig("hi-IN", "Google.hi-IN-Standard-A",
                    "क्या मैं सुरक्षा के लिए सिंचाई बंद कर दूँ? पुष्टि करने के लिए 1 दबाएँ या हाँ कहें। मना करने के लिए 2 दबाएँ या नहीं कहें।"),
            "Telugu", new LanguageConfig("te-IN", "Google.te-IN-Standard-A",
                    "భద్రత కోసం నీటిపారుదలను ఆపాలా? నిర్ధారించడానికి ఒకటి నొక్కండి లేదా అవును అని చెప్పండి. వద్దంటే రెండు నొక్కండి లేదా కాదు అని చెప్పండి."),
            "Malayalam", new LanguageConfig("ml-IN", "Google.ml-IN-Standard-A",
                    "സുരക്ഷയ്ക്കായി ജലസേചനം നിർത്തട്ടെയോ? സ്ഥിരീകരിക്കാൻ ഒന്ന് അമർത്തുക അല്ലെങ്കിൽ അതെ എന്ന് പറയുക. വേണ്ടെങ്കിൽ രണ്ട് അമർത്തുക അല്ലെങ്കിൽ ഇല്ല എന്ന് പറയുക.")
    );

    private final FarmService farmService;
    private final Map<String, CallContext> contexts = new ConcurrentHashMap<>();

    public FarmCallService(FarmService farmService) {
        this.farmService = farmService;
    }

    public CallStatus startCall(AnomalyRequest anomaly) {
        FarmerProfile profile = farmService.getFarmerProfile();
        if (profile == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Save farmer profile before starting a call");
        }
        String accountSid = requiredEnv("TWILIO_ACCOUNT_SID");
        String authToken = requiredEnv("TWILIO_AUTH_TOKEN");
        String fromNumber = requiredEnv("TWILIO_FROM_NUMBER");
        String publicBaseUrl = requiredEnv("TWILIO_PUBLIC_BASE_URL");

        LanguageConfig language = LANGUAGES.getOrDefault(profile.preferredLanguage(), LANGUAGES.get("English"));
        String contextId = UUID.randomUUID().toString();
        CallContext context = new CallContext(contextId, profile, anomaly, language, Instant.now());
        contexts.put(contextId, context);

        Twilio.init(accountSid, authToken);
        String voiceUrl = publicBaseUrl + "/api/farm/twilio/voice?contextId="
                + URLEncoder.encode(contextId, StandardCharsets.UTF_8);
        Call call = Call.creator(
                new PhoneNumber(profile.phoneNumber()),
                new PhoneNumber(fromNumber),
                URI.create(voiceUrl)
        ).create();

        context.callSid = call.getSid();
        return context.toStatus("Call started");
    }

    public String voiceXml(String contextId) {
        CallContext context = getContext(contextId);
        String actionUrl = callbackUrl(contextId, "/gather");
        return xmlResponse(
                say(context.language, anomalyAlert(context)),
                "<Gather input=\"speech dtmf\" action=\"" + escape(actionUrl)
                        + "\" method=\"POST\" speechTimeout=\"auto\" timeout=\"7\">"
                        + say(context.language, context.language.prompt)
                        + "</Gather>"
                        + say(context.language, noResponseMessage(context.profile.preferredLanguage()))
        );
    }

    public String processGather(String contextId, String speechResult, String digits) {
        CallContext context = getContext(contextId);
        if (isAffirmative(speechResult, digits, context.profile.preferredLanguage())) {
            context.approved = true;
            context.completed = true;
            farmService.updateIrrigation(false, true);
            context.liveGuidanceUrl = "https://meet.jit.si/AgriShield-" + context.id;
            context.message = completionMessage(context.profile.preferredLanguage());
            return xmlResponse(
                    say(context.language, context.message),
                    say(context.language, liveGuidanceMessage(context.profile.preferredLanguage()))
            );
        }

        context.message = cancelledMessage(context.profile.preferredLanguage());
        return xmlResponse(say(context.language, context.message));
    }

    public CallStatus status(String contextId) {
        return getContext(contextId).toStatus("Call status");
    }

    private CallContext getContext(String contextId) {
        CallContext context = contexts.get(contextId);
        if (context == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Call context not found");
        }
        return context;
    }

    private String callbackUrl(String contextId, String endpoint) {
        String publicBaseUrl = requiredEnv("TWILIO_PUBLIC_BASE_URL");
        return publicBaseUrl + "/api/farm/twilio" + endpoint + "?contextId="
                + URLEncoder.encode(contextId, StandardCharsets.UTF_8);
    }

    private boolean isAffirmative(String speech, String digits, String language) {
        if ("1".equals((digits == null ? "" : digits).trim())) return true;
        String answer = speech == null ? "" : speech.toLowerCase().trim();
        return switch (language) {
            case "Tamil" -> answer.contains("ஆம்") || answer.contains("ஆமாம்") || answer.contains("aam");
            case "Hindi" -> answer.contains("हाँ") || answer.contains("हां") || answer.contains("haan");
            case "Telugu" -> answer.contains("అవును") || answer.contains("avunu");
            case "Malayalam" -> answer.contains("അതെ") || answer.contains("athe");
            default -> answer.contains("yes") || answer.contains("okay") || answer.contains("ok");
        };
    }

    private String anomalyAlert(CallContext context) {
        String sensorId = context.anomaly.sensorId() == null || context.anomaly.sensorId().isBlank()
                ? "sensor"
                : context.anomaly.sensorId();
        String moisture = String.format(Locale.ROOT, "%.0f", context.anomaly.soilMoisture());
        return switch (context.profile.preferredLanguage()) {
            case "Tamil" -> "AgriShield எச்சரிக்கை. " + sensorId + " சென்சாரில் மண்ணின் ஈரப்பதம் "
                    + moisture + " சதவீதமாக பதிவாகியுள்ளது. இந்த அளவு அசாதாரணமானது.";
            case "Hindi" -> "AgriShield चेतावनी। " + sensorId + " सेंसर ने मिट्टी की नमी "
                    + moisture + " प्रतिशत बताई है। सिस्टम ने इस रीडिंग को असामान्य पाया है।";
            case "Telugu" -> "AgriShield హెచ్చరిక. " + sensorId + " సెన్సార్ మట్టి తేమను "
                    + moisture + " శాతంగా నమోదు చేసింది. ఈ రీడింగ్ అసాధారణంగా ఉంది.";
            case "Malayalam" -> "AgriShield മുന്നറിയിപ്പ്. " + sensorId + " സെൻസറിൽ മണ്ണിലെ ഈർപ്പം "
                    + moisture + " ശതമാനമായി രേഖപ്പെടുത്തി. ഈ റീഡിംഗ് അസാധാരണമാണ്.";
            default -> "AgriShield alert. " + sensorId + " reports soil moisture at "
                    + moisture + " percent. The system flagged this reading as abnormal.";
        };
    }

    private String noResponseMessage(String language) {
        return switch (language) {
            case "Tamil" -> "பதில் கிடைக்கவில்லை. எந்த மாற்றமும் செய்யப்படவில்லை. வணக்கம்.";
            case "Hindi" -> "कोई जवाब नहीं मिला। कोई बदलाव नहीं किया गया। नमस्ते।";
            case "Telugu" -> "సమాధానం రాలేదు. ఎలాంటి మార్పు చేయలేదు. వీడ్కోలు.";
            case "Malayalam" -> "മറുപടി ലഭിച്ചില്ല. മാറ്റങ്ങളൊന്നും വരുത്തിയില്ല. നമസ്കാരം.";
            default -> "No response received. No changes were made. Goodbye.";
        };
    }

    private String liveGuidanceMessage(String language) {
        return switch (language) {
            case "Tamil" -> "நேரடி வழிகாட்டல் அறை பண்ணை டாஷ்போர்டில் திறக்கப்படும். வணக்கம்.";
            case "Hindi" -> "लाइव सहायता कक्ष खेत के डैशबोर्ड पर खुलेगा। नमस्ते।";
            case "Telugu" -> "లైవ్ గైడెన్స్ గది ఫార్మ్ డాష్‌బోర్డ్‌లో తెరుచుకుంటుంది. వీడ్కోలు.";
            case "Malayalam" -> "ലൈവ് ഗൈഡൻസ് മുറി ഫാം ഡാഷ്ബോർഡിൽ തുറക്കും. നമസ്കാരം.";
            default -> "The live guidance room will open on the farm dashboard. Goodbye.";
        };
    }

    private String completionMessage(String language) {
        return switch (language) {
            case "Tamil" -> "சரி. பாதுகாப்பான நடவடிக்கை முடிந்துவிட்டது. எல்லாம் சரியாக இருக்கிறது. கவலைப்பட வேண்டாம், Farmer.";
            case "Hindi" -> "ठीक है। सुरक्षित कार्रवाई पूरी हो गई है। सिंचाई बंद कर दी गई है।";
            case "Telugu" -> "సరే. సురక్షిత చర్య పూర్తయింది. ఇప్పుడు అన్నీ సరిగ్గా ఉన్నాయి. రైతుగారూ, ఆందోళన చెందకండి.";
            case "Malayalam" -> "ശരി. സുരക്ഷിതമായ നടപടി പൂർത്തിയായി. ഇപ്പോൾ എല്ലാം ശരിയാണ്. കർഷകാ, വിഷമിക്കേണ്ട.";
            default -> "Okay. The safe action is complete. Everything is correct now. Do not worry, farmer.";
        };
    }

    private String cancelledMessage(String language) {
        return switch (language) {
            case "Tamil" -> "சரி. எந்த மாற்றமும் செய்யவில்லை. உங்கள் பண்ணை பாதுகாப்பாக கண்காணிக்கப்படுகிறது.";
            case "Hindi" -> "ठीक है। कोई बदलाव नहीं किया गया। आपके खेत की निगरानी जारी है।";
            case "Telugu" -> "సరే. ఎలాంటి మార్పు చేయలేదు. మీ పొలం సురక్షితంగా పర్యవేక్షించబడుతోంది.";
            case "Malayalam" -> "ശരി. മാറ്റങ്ങളൊന്നും വരുത്തിയിട്ടില്ല. നിങ്ങളുടെ കൃഷിയിടം സുരക്ഷിതമായി നിരീക്ഷിക്കുന്നു.";
            default -> "Okay. No changes were made. Your farm continues to be monitored safely.";
        };
    }

    private String say(LanguageConfig language, String message) {
        return "<Say language=\"" + escape(language.locale) + "\" voice=\"" + escape(language.voice)
                + "\">" + escape(message) + "</Say>";
    }

    private String xmlResponse(String... body) {
        return "<?xml version=\"1.0\" encoding=\"UTF-8\"?><Response>" + String.join("", body) + "</Response>";
    }

    private String escape(String value) {
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&apos;");
    }

    private String requiredEnv(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Missing environment variable: " + name);
        }
        return value;
    }

    public record CallStatus(
            String contextId,
            String callSid,
            boolean approved,
            boolean completed,
            String message,
            String liveGuidanceUrl
    ) {
    }

    private record LanguageConfig(String locale, String voice, String prompt) {
    }

    private static final class CallContext {
        private final String id;
        private final FarmerProfile profile;
        private final AnomalyRequest anomaly;
        private final LanguageConfig language;
        private final Instant startedAt;
        private String callSid;
        private boolean approved;
        private boolean completed;
        private String message = "Call is waiting for farmer confirmation";
        private String liveGuidanceUrl;

        private CallContext(String id, FarmerProfile profile, AnomalyRequest anomaly,
                            LanguageConfig language, Instant startedAt) {
            this.id = id;
            this.profile = profile;
            this.anomaly = anomaly;
            this.language = language;
            this.startedAt = startedAt;
        }

        private CallStatus toStatus(String ignored) {
            return new CallStatus(id, callSid, approved, completed, message, liveGuidanceUrl);
        }
    }
}
