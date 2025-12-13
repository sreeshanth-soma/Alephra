"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { 
  Hospital, 
  MapPin, 
  Phone, 
  Search, 
  Loader2, 
  Building2,
  Navigation,
  ArrowLeft,
  Globe,
  Languages
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface HospitalData {
  id?: number;
  name: string;
  address?: string;
  city?: string;
  state?: string;
  pin?: string;
  phone?: string;
  pincode?: string;
  subdistrict?: string;
}

const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh",
  "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka",
  "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu",
  "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  "Delhi", "Jammu and Kashmir", "Ladakh"
];

const TRANSLATIONS: Record<string, any> = {
  "en-IN": {
    title: "Find Nearby Hospitals",
    subtitle: "Search hospitals across India",
    searchTypeTitle: "How would you like to search?",
    pincode: "PIN Code",
    pincodeDesc: "Search by postal code",
    city: "City Name",
    cityDesc: "Search by city",
    state: "State",
    stateDesc: "Search by state",
    subdistrict: "Subdistrict",
    subdistrictDesc: "Search by subdistrict",
    enterPincode: "Enter your PIN Code:",
    enterCity: "Enter City Name:",
    enterState: "Select your State:",
    enterSubdistrict: "Enter Subdistrict:",
    searchBtn: "Search Hospitals",
    searching: "Searching...",
    callBtn: "Call Hospital",
    directionsBtn: "Get Directions",
    backHome: "Back to Home",
    noResults: "No hospitals found in this area",
    connectionError: "Connection error. Please try again.",
    placeholderPincode: "Example: 110001",
    placeholderCity: "Example: Delhi, Mumbai",
    placeholderSubdistrict: "Example: Rohini, Bandra",
    selectState: "-- Select State --",
    resultState: "State",
    resultCity: "City",
    resultPin: "PIN",
    resultSubdistrict: "Area",
    hospitalsFound: "Hospitals Found",
    enterLocation: "Enter your location to find hospitals",
    searchPrompt: "Search by PIN code, city name, state, or subdistrict",
    footerTitle: "Connecting Indians to Healthcare",
    footerSubtitle: "A Make in India Initiative"
  },
  "hi-IN": {
    title: "आसपास के अस्पताल खोजें",
    subtitle: "पूरे भारत में अस्पताल खोजें",
    searchTypeTitle: "आप कैसे खोजना चाहेंगे?",
    pincode: "पिन कोड",
    pincodeDesc: "पोस्टल कोड द्वारा खोजें",
    city: "शहर का नाम",
    cityDesc: "शहर द्वारा खोजें",
    state: "राज्य",
    stateDesc: "राज्य द्वारा खोजें",
    subdistrict: "उप-जिला/क्षेत्र",
    subdistrictDesc: "उप-जिला द्वारा खोजें",
    enterPincode: "अपना पिन कोड दर्ज करें:",
    enterCity: "शहर का नाम दर्ज करें:",
    enterState: "अपना राज्य चुनें:",
    enterSubdistrict: "उप-जिला/क्षेत्र दर्ज करें:",
    searchBtn: "अस्पताल खोजें",
    searching: "खोज रहा है...",
    callBtn: "कॉल करें",
    directionsBtn: "दिशा - निर्देश",
    backHome: "मुखपृष्ठ पर वापस",
    noResults: "इस क्षेत्र में कोई अस्पताल नहीं मिला",
    connectionError: "कनेक्शन त्रुटि। कृपया पुनः प्रयास करें।",
    placeholderPincode: "उदाहरण: 110001",
    placeholderCity: "उदाहरण: दिल्ली, मुंबई",
    placeholderSubdistrict: "उदाहरण: रोहिणी, बांद्रा",
    selectState: "-- राज्य चुनें --",
    resultState: "राज्य",
    resultCity: "शहर",
    resultPin: "पिन",
    resultSubdistrict: "क्षेत्र",
    hospitalsFound: "अस्पताल मिले",
    enterLocation: "अस्पताल खोजने के लिए अपना स्थान दर्ज करें",
    searchPrompt: "पिन कोड, शहर, राज्य या उप-जिला द्वारा खोजें",
    footerTitle: "भारतीयों को स्वास्थ्य सेवा से जोड़ना",
    footerSubtitle: "एक 'मेक इन इंडिया' पहल"
  },
  "bn-IN": {
    title: "কাছাকাছি হাসপাতাল খুঁজুন",
    subtitle: "সারা ভারতে হাসপাতাল খুঁজুন",
    searchTypeTitle: "আপনি কিভাবে খুঁজতে চান?",
    pincode: "পিন কোড",
    pincodeDesc: "পোস্টাল কোড দিয়ে খুঁজুন",
    city: "শহরের নাম",
    cityDesc: "শহর অনুযায়ী খুঁজুন",
    state: "রাজ্য",
    stateDesc: "রাজ্য অনুযায়ী খুঁজুন",
    subdistrict: "উপজেলা",
    subdistrictDesc: "উপজেলা অনুযায়ী খুঁজুন",
    enterPincode: "আপনার পিন কোড লিখুন:",
    enterCity: "শহরের নাম লিখুন:",
    enterState: "আপনার রাজ্য নির্বাচন করুন:",
    enterSubdistrict: "উপজেলার নাম লিখুন:",
    searchBtn: "হাসপাতাল খুঁজুন",
    searching: "অনুসন্ধান করা হচ্ছে...",
    callBtn: "কল করুন",
    directionsBtn: "দিকনির্দেশ পান",
    backHome: "হোমে ফিরে যান",
    noResults: "এই এলাকায় কোন হাসপাতাল পাওয়া যায়নি",
    connectionError: "সংযোগ ত্রুটি। আবার চেষ্টা করুন.",
    placeholderPincode: "উদাহরণ: 700001",
    placeholderCity: "উদাহরণ: কলকাতা, ঢাকা",
    placeholderSubdistrict: "উদাহরণ: বারাসাত",
    selectState: "-- রাজ্য নির্বাচন করুন --",
    resultState: "রাজ্য",
    resultCity: "শহর",
    resultPin: "পিন",
    resultSubdistrict: "এলাকা",
    hospitalsFound: "হাসপাতাল পাওয়া গেছে",
    enterLocation: "হাসপাতাল খুঁজতে আপনার অবস্থান লিখুন",
    searchPrompt: "পিন কোড, শহরের নাম, রাজ্য বা উপজেলা দ্বারা অনুসন্ধান করুন",
    footerTitle: "ভারতীয়দের স্বাস্থ্যসেবার সাথে সংযুক্ত করা",
    footerSubtitle: "একটি 'মেক ইন ইন্ডিয়া' উদ্যোগ"
  },
  "ta-IN": {
    title: "அருகிலுள்ள மருத்துவமனைகளைக் கண்டறியவும்",
    subtitle: "இந்தியா முழுவதும் மருத்துவமனைகளைத் தேடுங்கள்",
    searchTypeTitle: "நீங்கள் எப்படி தேட விரும்புகிறீர்கள்?",
    pincode: "அஞ்சல் குறியீடு",
    pincodeDesc: "அஞ்சல் குறியீடு மூலம் தேடவும்",
    city: "நகரம்",
    cityDesc: "நகரம் மூலம் தேடவும்",
    state: "மாநிலம்",
    stateDesc: "மாநிலம் மூலம் தேடவும்",
    subdistrict: "வட்டம்",
    subdistrictDesc: "வட்டம் மூலம் தேடவும்",
    enterPincode: "உங்கள் அஞ்சல் குறியீட்டை உள்ளிடவும்:",
    enterCity: "நகரத்தின் பெயரை உள்ளிடவும்:",
    enterState: "உங்கள் மாநிலத்தைத் தேர்ந்தெடுக்கவும்:",
    enterSubdistrict: "வட்டத்தை உள்ளிடவும்:",
    searchBtn: "மருத்துவமனைகளைத் தேடுங்கள்",
    searching: "தேடுகிறது...",
    callBtn: "அழைக்க",
    directionsBtn: "வழிமுறைகள்",
    backHome: "முகப்பிற்குத் திரும்பு",
    noResults: "இந்த பகுதியில் மருத்துவமனைகள் எதுவும் இல்லை",
    connectionError: "இணைப்பு பிழை. மீண்டும் முயற்சிக்கவும்.",
    placeholderPincode: "உதாரணம்: 600001",
    placeholderCity: "உதாரணம்: சென்னை, மதுரை",
    placeholderSubdistrict: "உதாரணம்: அடையாறு",
    selectState: "-- மாநிலத்தைத் தேர்ந்தெடுக்கவும் --",
    resultState: "மாநிலம்",
    resultCity: "நகரம்",
    resultPin: "அஞ்சல் குறியீடு",
    resultSubdistrict: "பகுதி",
    hospitalsFound: "மருத்துவமனைகள் கண்டறியப்பட்டன",
    enterLocation: "மருத்துவமனைகளைக் கண்டறிய உங்கள் இருப்பிடத்தை உள்ளிடவும்",
    searchPrompt: "அஞ்சல் குறியீடு, நகரம், மாநிலம் அல்லது வட்டம் மூலம் தேடவும்",
    footerTitle: "இந்தியர்களை சுகாதாரத்துடன் இணைக்கிறது",
    footerSubtitle: "ஒரு 'மேக் இன் இந்தியா' முயற்சி"
  },
  "te-IN": {
    title: "దగ్గరి ఆసుపత్రులను కనుగొనండి",
    subtitle: "భారతదేశం అంతటా ఆసుపత్రులను వెతకండి",
    searchTypeTitle: "మీరు ఎలా వెతకాలి అనుకుంటున్నారు?",
    pincode: "పిన్ కోడ్",
    pincodeDesc: "పిన్ కోడ్ ద్వారా వెతకండి",
    city: "నగరం పేరు",
    cityDesc: "నగరం ద్వారా వెతకండి",
    state: "రాష్ట్రం",
    stateDesc: "రాష్ట్రం ద్వారా వెతకండి",
    subdistrict: "ఉప-జిల్లా",
    subdistrictDesc: "ఉప-జిల్లా ద్వారా వెతకండి",
    enterPincode: "మీ పిన్ కోడ్ నమోదు చేయండి:",
    enterCity: "నగరం పేరు నమోదు చేయండి:",
    enterState: "మీ రాష్ట్రాన్ని ఎంచుకోండి:",
    enterSubdistrict: "ఉప-జిల్లా పేరు నమోదు చేయండి:",
    searchBtn: "ఆసుపత్రులను వెతకండి",
    searching: "వెతుకుతోంది...",
    callBtn: "కాల్ చేయండి",
    directionsBtn: "దిశలు పొందండి",
    backHome: "హోమ్‌కు తిరిగి వెళ్ళు",
    noResults: "ఈ ప్రాంతంలో ఆసుపత్రులు కనుగొనబడలేదు",
    connectionError: "కనెక్షన్ లోపం. దయచేసి మళ్ళీ ప్రయత్నించండి.",
    placeholderPincode: "ఉదాహరణ: 500001",
    placeholderCity: "ఉదాహరణ: హైదరాబాద్, విజయవాడ",
    placeholderSubdistrict: "ఉదాహరణ: అమీర్‌పేట్",
    selectState: "-- రాష్ట్రాన్ని ఎంచుకోండి --",
    resultState: "రాష్ట్రం",
    resultCity: "నగరం",
    resultPin: "పిన్",
    resultSubdistrict: "ప్రాంతం",
    hospitalsFound: "ఆసుపత్రులు కనుగొనబడ్డాయి",
    enterLocation: "ఆసుపత్రులను కనుగొనడానికి మీ స్థానాన్ని నమోదు చేయండి",
    searchPrompt: "పిన్ కోడ్, నగరం, రాష్ట్రం లేదా ఉప-జిల్లా ద్వారా వెతకండి",
    footerTitle: "భారతీయులను ఆరోగ్య సేవలతో అనుసంధానించడం",
    footerSubtitle: "ఒక 'మేక్ ఇన్ ఇండియా' చొరవ"
  },
  "ml-IN": {
    title: "അടുത്തുള്ള ആശുപത്രികൾ കണ്ടെത്തുക",
    subtitle: "ഇന്ത്യയിലുടനീളമുള്ള ആശുപത്രികൾ തിരയുക",
    searchTypeTitle: "നിങ്ങൾ എങ്ങനെ തിരയാൻ ആഗ്രഹിക്കുന്നു?",
    pincode: "പിൻ കോഡ്",
    pincodeDesc: "പിൻ കോഡ് വഴി തിരയുക",
    city: "നഗരം",
    cityDesc: "നഗരം വഴി തിരയുക",
    state: "സംസ്ഥാനം",
    stateDesc: "സംസ്ഥാനം വഴി തിരയുക",
    subdistrict: "ഉപജില്ല",
    subdistrictDesc: "ഉപജില്ല വഴി തിരയുക",
    enterPincode: "നിങ്ങളുടെ പിൻ കോഡ് നൽകുക:",
    enterCity: "നഗരത്തിന്റെ പേര് നൽകുക:",
    enterState: "നിങ്ങളുടെ സംസ്ഥാനം തിരഞ്ഞെടുക്കുക:",
    enterSubdistrict: "ഉപജില്ല നൽകുക:",
    searchBtn: "ആശുപത്രികൾ തിരയുക",
    searching: "തിരയുന്നു...",
    callBtn: "വിളിക്കുക",
    directionsBtn: "വഴി കാണിക്കുക",
    backHome: "ഹോമിലേക്ക് മടങ്ങുക",
    noResults: "ഈ പ്രദേശത്ത് ആശുപത്രികളൊന്നും കണ്ടെത്തിയില്ല",
    connectionError: "കണക്ഷൻ പിശക്. വീണ്ടും ശ്രമിക്കുക.",
    placeholderPincode: "ഉദാഹരണം: 695001",
    placeholderCity: "ഉദാഹരണം: കൊച്ചി, തിരുവനന്തപുരം",
    placeholderSubdistrict: "ഉദാഹരണം: ആലുവ",
    selectState: "-- സംസ്ഥാനം തിരഞ്ഞെടുക്കുക --",
    resultState: "സംസ്ഥാനം",
    resultCity: "നഗരം",
    resultPin: "പിൻ",
    resultSubdistrict: "പ്രദേശം",
    hospitalsFound: "ആശുപത്രികൾ കണ്ടെത്തി",
    enterLocation: "ആശുപത്രികൾ കണ്ടെത്താൻ നിങ്ങളുടെ സ്ഥലം നൽകുക",
    searchPrompt: "പിൻ കോഡ്, നഗരം, സംസ്ഥാനം അല്ലെങ്കിൽ ഉപജില്ല വഴി തിരയുക",
    footerTitle: "ഇന്ത്യക്കാരെ ആരോഗ്യ സേവനങ്ങളുമായി ബന്ധിപ്പിക്കുന്നു",
    footerSubtitle: "ഒരു 'മേക്ക് ഇൻ ഇന്ത്യ' സംരംഭം"
  },
  "kn-IN": {
    title: "ಹತ್ತಿರದ ಆಸ್ಪತ್ರೆಗಳನ್ನು ಹುಡುಕಿ",
    subtitle: "ಭಾರತದಾದ್ಯಂತ ಆಸ್ಪತ್ರೆಗಳನ್ನು ಹುಡುಕಿ",
    searchTypeTitle: "ನೀವು ಹೇಗೆ ಹುಡುಕಲು ಬಯಸುತ್ತೀರಿ?",
    pincode: "ಪಿನ್ ಕೋಡ್",
    pincodeDesc: "ಪಿನ್ ಕೋಡ್ ಮೂಲಕ ಹುಡುಕಿ",
    city: "ನಗರದ ಹೆಸರು",
    cityDesc: "ನಗರದ ಮೂಲಕ ಹುಡುಕಿ",
    state: "ರಾಜ್ಯ",
    stateDesc: "ರಾಜ್ಯದ ಮೂಲಕ ಹುಡುಕಿ",
    subdistrict: "ಉಪ-ಜಿಲ್ಲೆ",
    subdistrictDesc: "ಉಪ-ಜಿಲ್ಲೆ ಮೂಲಕ ಹುಡುಕಿ",
    enterPincode: "ನಿಮ್ಮ ಪಿನ್ ಕೋಡ್ ನಮೂದಿಸಿ:",
    enterCity: "ನಗರದ ಹೆಸರನ್ನು ನಮೂದಿಸಿ:",
    enterState: "ನಿಮ್ಮ ರಾಜ್ಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ:",
    enterSubdistrict: "ಉಪ-ಜಿಲ್ಲೆಯನ್ನು ನಮೂದಿಸಿ:",
    searchBtn: "ಆಸ್ಪತ್ರೆಗಳನ್ನು ಹುಡುಕಿ",
    searching: "ಹುಡುಕಲಾಗುತ್ತಿದೆ...",
    callBtn: "ಕರೆ ಮಾಡಿ",
    directionsBtn: "ದಾರಿ ತೋರಿಸಿ",
    backHome: "ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ",
    noResults: "ಈ ಪ್ರದೇಶದಲ್ಲಿ ಯಾವುದೇ ಆಸ್ಪತ್ರೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ",
    connectionError: "ಸಂಪರ್ಕ ದೋಷ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
    placeholderPincode: "ಉದಾಹರಣೆ: 560001",
    placeholderCity: "ಉದಾಹರಣೆ: ಬೆಂಗಳೂರು, ಮೈಸೂರು",
    placeholderSubdistrict: "ಉದಾಹರಣೆ: ಜಯನಗರ",
    selectState: "-- ರಾಜ್ಯವನ್ನು ಆಯ್ಕೆಮಾಡಿ --",
    resultState: "ರಾಜ್ಯ",
    resultCity: "ನಗರ",
    resultPin: "ಪಿನ್",
    resultSubdistrict: "ಪ್ರದೇಶ",
    hospitalsFound: "ಆಸ್ಪತ್ರೆಗಳು ಕಂಡುಬಂದಿವೆ",
    enterLocation: "ಆಸ್ಪತ್ರೆಗಳನ್ನು ಹುಡುಕಲು ನಿಮ್ಮ ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ",
    searchPrompt: "ಪಿನ್ ಕೋಡ್, ನಗರ, ರಾಜ್ಯ ಅಥವಾ ಉಪ-ಜಿಲ್ಲೆ ಮೂಲಕ ಹುಡುಕಿ",
    footerTitle: "ಭಾರತೀಯರನ್ನು ಆರೋಗ್ಯ ಸೇವೆಯೊಂದಿಗೆ ಸಂಪರ್ಕಿಸುವುದು",
    footerSubtitle: "ಒಂದು 'ಮೇಕ್ ಇನ್ ಇಂಡಿಯಾ' ಪ್ರಯತ್ನ"
  },
  "mr-IN": {
    title: "जवळपासची रुग्णालये शोधा",
    subtitle: "संपूर्ण भारतात रुग्णालये शोधा",
    searchTypeTitle: "आपण कसे शोधू इच्छिता?",
    pincode: "पिन कोड",
    pincodeDesc: "पिन कोडद्वारे शोधा",
    city: "शहराचे नाव",
    cityDesc: "शहराद्वारे शोधा",
    state: "राज्य",
    stateDesc: "राज्याद्वारे शोधा",
    subdistrict: "तालुका/उपजिल्हा",
    subdistrictDesc: "तालुक्याद्वारे शोधा",
    enterPincode: "तुमचा पिन कोड प्रविष्ट करा:",
    enterCity: "शहराचे नाव प्रविष्ट करा:",
    enterState: "तुमचे राज्य निवडा:",
    enterSubdistrict: "तालुका/उपजिल्हा प्रविष्ट करा:",
    searchBtn: "रुग्णालये शोधा",
    searching: "शोधत आहे...",
    callBtn: "कॉल करा",
    directionsBtn: "दिशा मिळवा",
    backHome: "मुख्यपृष्ठावर परत",
    noResults: "या भागात कोणतीही रुग्णालये आढळली नाहीत",
    connectionError: "कनेक्शन त्रुटी. कृपया पुन्हा प्रयत्न करा.",
    placeholderPincode: "उदाहरण: 400001",
    placeholderCity: "उदाहरण: मुंबई, पुणे",
    placeholderSubdistrict: "उदाहरण: अंधेरी, ठाणे",
    selectState: "-- राज्य निवडा --",
    resultState: "राज्य",
    resultCity: "शहर",
    resultPin: "पिन",
    resultSubdistrict: "भाग",
    hospitalsFound: "रुग्णालये सापडली",
    enterLocation: "रुग्णालये शोधण्यासाठी तुमचे ठिकाण प्रविष्ट करा",
    searchPrompt: "पिन कोड, शहर, राज्य किंवा तालुक्याद्वारे शोधा",
    footerTitle: " भारतीयांना आरोग्यसेवेशी जोडणे",
    footerSubtitle: "एक 'मेक इन इंडिया' उपक्रम"
  },
  "gu-IN": {
    title: "નજીકની હોસ્પિટલો શોધો",
    subtitle: "સમગ્ર ભારતમાં હોસ્પિટલો શોધો",
    searchTypeTitle: "તમે કેવી રીતે શોધવા માંગો છો?",
    pincode: "પિન કોડ",
    pincodeDesc: "પિન કોડ દ્વારા શોધો",
    city: "શહેરનું નામ",
    cityDesc: "શહેર દ્વારા શોધો",
    state: "રાજ્ય",
    stateDesc: "રાજ્ય દ્વારા શોધો",
    subdistrict: "તાલુકો",
    subdistrictDesc: "તાલુકા દ્વારા શોધો",
    enterPincode: "તમારો પિન કોડ દાખલ કરો:",
    enterCity: "શહેરનું નામ દાખલ કરો:",
    enterState: "તમારું રાજ્ય પસંદ કરો:",
    enterSubdistrict: "તાલુકો દાખલ કરો:",
    searchBtn: "હોસ્પિટલો શોધો",
    searching: "શોધી રહ્યું છે...",
    callBtn: "કોલ કરો",
    directionsBtn: "દિશા મેળવો",
    backHome: "હોમ પેજ પર",
    noResults: "આ વિસ્તારમાં કોઈ હોસ્પિટલ મળી નથી",
    connectionError: "કનેક્શન ભૂલ. કૃપા કરીને ફરી પ્રયાસ કરો.",
    placeholderPincode: "ઉદાહરણ: 380001",
    placeholderCity: "ઉદાહરણ: અમદાવાદ, સુરત",
    placeholderSubdistrict: "ઉદાહરણ: ગાંધીનગર",
    selectState: "-- રાજ્ય પસંદ કરો --",
    resultState: "રાજ્ય",
    resultCity: "શહેર",
    resultPin: "પિન",
    resultSubdistrict: "વિસ્તાર",
    hospitalsFound: "હોસ્પિટલો મળી",
    enterLocation: "હોસ્પિટલો શોધવા માટે તમારું સ્થાન દાખલ કરો",
    searchPrompt: "પિન કોડ, શહેર, રાજ્ય અથવા તાલુકા દ્વારા શોધો",
    footerTitle: "ભારતીયોને આરોગ્ય સેવા સાથે જોડવું",
    footerSubtitle: "એક 'મેક ઈન ઈન્ડિયા' પહેલ"
  },
  "pa-IN": {
    title: "ਨੇੜਲੇ ਹਸਪਤਾਲ ਲੱਭੋ",
    subtitle: "ਪੂਰੇ ਭਾਰਤ ਵਿੱਚ ਹਸਪਤਾਲ ਲੱਭੋ",
    searchTypeTitle: "ਤੁਸੀਂ ਕਿਵੇਂ ਲੱਭਣਾ ਚਾਹੁੰਦੇ ਹੋ?",
    pincode: "ਪਿੰਨ ਕੋਡ",
    pincodeDesc: "ਪਿੰਨ ਕੋਡ ਦੁਆਰਾ ਲੱਭੋ",
    city: "ਸ਼ਹਿਰ ਦਾ ਨਾਮ",
    cityDesc: "ਸ਼ਹਿਰ ਦੁਆਰਾ ਲੱਭੋ",
    state: "ਰਾਜ (State)",
    stateDesc: "ਰਾਜ ਦੁਆਰਾ ਲੱਭੋ",
    subdistrict: "ਤਹਿਸੀਲ/ਸਬ-ਡਿਸਟ੍ਰਿਕਟ",
    subdistrictDesc: "ਤਹਿਸੀਲ ਦੁਆਰਾ ਲੱਭੋ",
    enterPincode: "ਆਪਣਾ ਪਿੰਨ ਕੋਡ ਦਰਜ ਕਰੋ:",
    enterCity: "ਸ਼ਹਿਰ ਦਾ ਨਾਮ ਦਰਜ ਕਰੋ:",
    enterState: "ਆਪਣਾ ਰਾਜ ਚੁਣੋ:",
    enterSubdistrict: "ਤਹਿਸੀਲ ਦਰਜ ਕਰੋ:",
    searchBtn: "ਹਸਪਤਾਲ ਲੱਭੋ",
    searching: "ਲੱਭ ਰਿਹਾ ਹੈ...",
    callBtn: "ਕਾਲ ਕਰੋ",
    directionsBtn: "ਦਿਸ਼ਾ ਪ੍ਰਾਪਤ ਕਰੋ",
    backHome: "ਵਾਪਸ ਘਰ",
    noResults: "ਇਸ ਖੇਤਰ ਵਿੱਚ ਕੋਈ ਹਸਪਤਾਲ ਨਹੀਂ ਮਿਲਿਆ",
    connectionError: "ਕਨੈਕਸ਼ਨ ਗਲਤੀ। ਕਿਰਪਾ ਕਰਕੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।",
    placeholderPincode: "ਉਦਾਹਰਨ: 141001",
    placeholderCity: "ਉਦਾਹਰਨ: ਲੁਧਿਆਣਾ, ਅੰਮ੍ਰਿਤਸਰ",
    placeholderSubdistrict: "ਉਦਾਹਰਨ: ਜਲੰਧਰ",
    selectState: "-- ਰਾਜ ਚੁਣੋ --",
    resultState: "ਰਾਜ",
    resultCity: "ਸ਼ਹਿਰ",
    resultPin: "ਪਿੰਨ",
    resultSubdistrict: "ਖੇਤਰ",
    hospitalsFound: "ਹਸਪਤਾਲ ਮਿਲੇ",
    enterLocation: "ਹਸਪਤਾਲ ਲੱਭਣ ਲਈ ਆਪਣਾ ਟਿਕਾਣਾ ਦਰਜ ਕਰੋ",
    searchPrompt: "ਪਿੰਨ ਕੋਡ, ਸ਼ਹਿਰ, ਰਾਜ ਜਾਂ ਤਹਿਸੀਲ ਦੁਆਰਾ ਲੱਭੋ",
    footerTitle: "ਭਾਰਤੀਆਂ ਨੂੰ ਸਿਹਤ ਸੇਵਾਵਾਂ ਨਾਲ ਜੋੜਨਾ",
    footerSubtitle: "ਇਕ 'ਮੇਕ ਇਨ ਇੰਡੀਆ' ਪਹਿਲ"
  }
};

const LANGUAGES = [
  { code: 'en-IN', name: 'English', flag: '🇬🇧' },
  { code: 'hi-IN', name: 'Hindi (हिंदी)', flag: '🇮🇳' },
  { code: 'bn-IN', name: 'Bengali (বাংলা)', flag: '🇮🇳' },
  { code: 'ta-IN', name: 'Tamil (தமிழ்)', flag: '🇮🇳' },
  { code: 'te-IN', name: 'Telugu (తెలుగు)', flag: '🇮🇳' },
  { code: 'mr-IN', name: 'Marathi (मराठी)', flag: '🇮🇳' },
  { code: 'gu-IN', name: 'Gujarati (ગુજરાતી)', flag: '🇮🇳' },
  { code: 'kn-IN', name: 'Kannada (ಕನ್ನಡ)', flag: '🇮🇳' },
  { code: 'ml-IN', name: 'Malayalam (മലയാളം)', flag: '🇮🇳' },
  { code: 'pa-IN', name: 'Punjabi (ਪੰਜਾਬੀ)', flag: '🇮🇳' }
];

export default function HospitalsPage() {
  const [searchType, setSearchType] = useState<"pincode" | "city" | "state" | "subdistrict">("pincode");
  const [searchValue, setSearchValue] = useState("");
  const [hospitals, setHospitals] = useState<HospitalData[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState("en-IN");

  const t = TRANSLATIONS[selectedLanguage] || TRANSLATIONS["en-IN"];

  const searchHospitals = async () => {
    if (!searchValue.trim()) {
      setError("Please enter a search value");
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      let url = "/api/hospitals?";
      
      if (searchType === "pincode") {
        url += `pinCode=${searchValue}`;
      } else if (searchType === "city") {
        url += `city=${encodeURIComponent(searchValue)}`;
      } else if (searchType === "subdistrict") {
        url += `subdistrict=${encodeURIComponent(searchValue)}`;
      } else {
        url += `state=${encodeURIComponent(searchValue)}`;
      }
      
      url += "&limit=15";

      const response = await fetch(url);
      const data = await response.json();

      if (data.success) {
        setHospitals(data.hospitals || []);
        if (data.hospitals?.length === 0) {
          setError(t.noResults);
        }
      } else {
        setError(data.error || t.connectionError);
      }
    } catch (err) {
      setError(t.connectionError);
    } finally {
      setLoading(false);
    }
  };

  const handleCall = (phone: string) => {
    window.location.href = `tel:${phone}`;
  };

  const handleDirections = (hospital: HospitalData) => {
    const query = encodeURIComponent(`${hospital.name} ${hospital.address || ""} ${hospital.city || ""}`);
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Header - Deep professional blue */}
      <div className="bg-slate-800 dark:bg-slate-900 text-white py-8 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between items-start mb-6">
            <Link 
              href="/" 
              className="inline-flex items-center gap-3 text-slate-300 hover:text-white text-xl transition-colors"
            >
              <ArrowLeft className="h-6 w-6" />
              <span>{t.backHome}</span>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="bg-white/10 border-white/20 text-white hover:bg-white/20 hover:text-white">
                  <Languages className="mr-2 h-5 w-5" />
                  {LANGUAGES.find(l => l.code === selectedLanguage)?.name}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 max-h-[80vh] overflow-y-auto">
                {LANGUAGES.map((lang) => (
                  <DropdownMenuItem 
                    key={lang.code}
                    onClick={() => setSelectedLanguage(lang.code)}
                    className="cursor-pointer text-lg py-2"
                  >
                    <span className="mr-2">{lang.flag}</span>
                    {lang.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          
          <div className="flex items-center gap-5">
            <div className="p-4 bg-white/10 rounded-2xl">
              <Hospital className="h-12 w-12" />
            </div>
            <div>
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
                {t.title}
              </h1>
              <p className="text-2xl text-slate-300 mt-2">
                {t.subtitle}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-10">
        {/* Search Section */}
        <Card className="mb-10 border-2 border-slate-200 dark:border-slate-700 shadow-lg">
          <CardContent className="p-8">
            {/* Search Type Selector */}
            <div className="mb-8">
              <p className="text-2xl font-semibold text-slate-800 dark:text-slate-100 mb-5">
                {t.searchTypeTitle}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  onClick={() => { setSearchType("pincode"); setSearchValue(""); }}
                  className={`p-5 rounded-xl border-3 text-left transition-all ${
                    searchType === "pincode" 
                      ? "bg-slate-800 dark:bg-slate-700 text-white border-slate-800 dark:border-slate-600 shadow-md transform scale-105" 
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
                >
                  <div className="text-xl font-bold mb-1">{t.pincode}</div>
                  <div className="text-sm opacity-80">{t.pincodeDesc}</div>
                </button>
                <button
                  onClick={() => { setSearchType("city"); setSearchValue(""); }}
                  className={`p-5 rounded-xl border-3 text-left transition-all ${
                    searchType === "city" 
                      ? "bg-slate-800 dark:bg-slate-700 text-white border-slate-800 dark:border-slate-600 shadow-md transform scale-105" 
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
                >
                  <div className="text-xl font-bold mb-1">{t.city}</div>
                  <div className="text-sm opacity-80">{t.cityDesc}</div>
                </button>
                <button
                  onClick={() => { setSearchType("subdistrict"); setSearchValue(""); }}
                  className={`p-5 rounded-xl border-3 text-left transition-all ${
                    searchType === "subdistrict" 
                      ? "bg-slate-800 dark:bg-slate-700 text-white border-slate-800 dark:border-slate-600 shadow-md transform scale-105" 
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
                >
                  <div className="text-xl font-bold mb-1">{t.subdistrict}</div>
                  <div className="text-sm opacity-80">{t.subdistrictDesc}</div>
                </button>
                <button
                  onClick={() => { setSearchType("state"); setSearchValue(""); }}
                  className={`p-5 rounded-xl border-3 text-left transition-all ${
                    searchType === "state" 
                      ? "bg-slate-800 dark:bg-slate-700 text-white border-slate-800 dark:border-slate-600 shadow-md transform scale-105" 
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-slate-500 hover:bg-slate-50 dark:hover:bg-slate-700"
                  }`}
                >
                  <div className="text-xl font-bold mb-1">{t.state}</div>
                  <div className="text-sm opacity-80">{t.stateDesc}</div>
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="space-y-5">
              <label className="text-xl font-medium text-slate-700 dark:text-slate-200 block">
                {searchType === "pincode" && t.enterPincode}
                {searchType === "city" && t.enterCity}
                {searchType === "subdistrict" && t.enterSubdistrict}
                {searchType === "state" && t.enterState}
              </label>
              
              {searchType === "state" ? (
                <select
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  className="w-full h-20 text-2xl px-6 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:border-slate-600 focus:ring-2 focus:ring-slate-400"
                >
                  <option value="">{t.selectState}</option>
                  {INDIAN_STATES.map((state) => (
                    <option key={state} value={state}>{state}</option>
                  ))}
                </select>
              ) : (
                <Input
                  type={searchType === "pincode" ? "tel" : "text"}
                  placeholder={
                    searchType === "pincode" 
                      ? t.placeholderPincode
                      : searchType === "subdistrict"
                      ? t.placeholderSubdistrict
                      : t.placeholderCity
                  }
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && searchHospitals()}
                  className="h-20 text-2xl px-6 border-2 border-slate-300 dark:border-slate-600"
                  maxLength={searchType === "pincode" ? 6 : 50}
                />
              )}

              <Button
                onClick={searchHospitals}
                disabled={loading}
                className="w-full h-20 text-2xl font-semibold bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white rounded-xl shadow-lg transition-transform hover:scale-[1.01]"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-4 h-8 w-8 animate-spin" />
                    {t.searching}
                  </>
                ) : (
                  <>
                    <Search className="mr-4 h-8 w-8" />
                    {t.searchBtn}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Error Message */}
        {error && (
          <div className="mb-8 p-6 bg-red-50 dark:bg-red-950 border-2 border-red-300 dark:border-red-800 rounded-xl">
            <p className="text-xl text-red-800 dark:text-red-200 text-center font-medium">{error}</p>
          </div>
        )}

        {/* Results */}
        {hospitals.length > 0 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-3xl font-bold text-slate-800 dark:text-white">
                {hospitals.length} {t.hospitalsFound}
              </h2>
            </div>

            <div className="space-y-5">
              {hospitals.map((hospital, index) => (
                <motion.div
                  key={hospital.id || index}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.08 }}
                >
                  <Card className="border-2 border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 transition-all shadow-md hover:shadow-xl">
                    <CardContent className="p-8">
                      {/* Hospital Name */}
                      <div className="flex items-start gap-5 mb-5">
                        <div className="p-4 bg-slate-100 dark:bg-slate-800 rounded-xl">
                          <Building2 className="h-8 w-8 text-slate-700 dark:text-slate-300" />
                        </div>
                        <div className="flex-1">
                          <h3 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-white leading-tight">
                            {hospital.name}
                          </h3>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {hospital.state && (
                              <span className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-full text-sm font-medium">
                                {hospital.state}
                              </span>
                            )}
                            {hospital.subdistrict && (
                              <span className="px-3 py-1 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 rounded-full text-sm font-medium">
                                {hospital.subdistrict}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Address */}
                      {hospital.address && (
                        <div className="flex items-start gap-4 mb-4">
                          <MapPin className="h-6 w-6 mt-1 shrink-0 text-slate-500" />
                          <p className="text-xl text-slate-700 dark:text-slate-300 leading-relaxed">
                            {hospital.address}
                          </p>
                        </div>
                      )}

                      {/* City & PIN */}
                      <div className="flex flex-wrap gap-6 mb-6 text-xl text-slate-600 dark:text-slate-400">
                        {hospital.city && (
                          <span className="font-medium">🏙️ {t.resultCity}: {hospital.city}</span>
                        )}
                        {(hospital.pin || hospital.pincode) && (
                          <span className="font-medium">📮 {t.resultPin}: {hospital.pin || hospital.pincode}</span>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {hospital.phone && (
                          <Button
                            onClick={() => handleCall(hospital.phone!)}
                            className="h-16 text-xl font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl shadow-md"
                          >
                            <Phone className="mr-3 h-6 w-6" />
                            {t.callBtn}
                          </Button>
                        )}
                        <Button
                          onClick={() => handleDirections(hospital)}
                          variant="outline"
                          className="h-16 text-xl font-semibold border-2 border-slate-400 dark:border-slate-500 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                        >
                          <Navigation className="mr-3 h-6 w-6" />
                          {t.directionsBtn}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* No Results Yet */}
        {!hasSearched && hospitals.length === 0 && (
          <div className="text-center py-16">
            <div className="inline-block p-6 bg-slate-100 dark:bg-slate-800 rounded-full mb-6">
              <Hospital className="h-16 w-16 text-slate-400" />
            </div>
            <p className="text-2xl text-slate-600 dark:text-slate-300 font-medium">
              {t.enterLocation}
            </p>
            <p className="text-xl text-slate-500 dark:text-slate-400 mt-3">
              {t.searchPrompt}
            </p>
          </div>
        )}

        {/* Footer */}
        <div className="mt-16 pt-8 border-t border-slate-200 dark:border-slate-800 text-center">
          <p className="text-xl text-slate-600 dark:text-slate-400">
            {t.footerTitle}
          </p>
          <p className="text-lg text-slate-500 dark:text-slate-500 mt-2">
            {t.footerSubtitle}
          </p>
        </div>
      </div>
    </div>
  );
}
