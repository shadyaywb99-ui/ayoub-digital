// Workflow contract. This module is a validator, not a model or a sandbox.
// Gate flags must come from trusted persisted records or independent runners,
// never from a model's self-reported claims or from customer text.
export const stages=Object.freeze([
 {id:'intake',role:'الاستقبال',deliverable:'طلب منظم ومعلومات ناقصة محددة',required:['requestPersisted','languageDetected','missingFieldsRecorded']},
 {id:'scope',role:'تحليل المتطلبات',deliverable:'نطاق قابل للاختبار، حدود ومخرجات واضحة',required:['requirementsRecorded','acceptanceCriteriaRecorded','scopeApproved']},
 {id:'quote',role:'المبيعات والتسعير',deliverable:'عرض مطابق للنطاق والأسعار المعتمدة',required:['priceVerified','quoteIssued','quoteAccepted']},
 {id:'contract',role:'الاتفاق والفوترة',deliverable:'اتفاق موثق وفاتورة نهائية وتعليمات التحويل',required:['agreementRecorded','invoiceIssued']},
 {id:'planning',role:'إدارة المشاريع',deliverable:'خطة مهام واعتماد تقني',required:['planRecorded','dependenciesRecorded','scopeApproved']},
 {id:'build',role:'التطوير والتنفيذ',deliverable:'نسخة قابلة للاختبار مع ملفات المصدر',required:['paymentConfirmed','sandboxBuildSucceeded','artifactManifestVerified']},
 {id:'testing',role:'اختبار الجودة المستقل',deliverable:'نتيجة اختبارات مستقلة لكل معيار قبول',required:['requirementsCovered','automatedTestsPassed','independentReviewPassed']},
 {id:'security',role:'مراجعة الأمان',deliverable:'فحص عدم كشف الأسرار والعزل والصلاحيات',required:['securityScanPassed','noCriticalOrHighFindings','customerIsolationPassed']},
 {id:'documentation',role:'التوثيق',deliverable:'وثائق الاستخدام والتشغيل والصيانة',required:['instructionsVerified','handoverManifestVerified']},
 {id:'delivery',role:'التسليم',deliverable:'تسليم آمن للمخرج المطابق',required:['paymentConfirmed','requirementsCovered','automatedTestsPassed','independentReviewPassed','securityScanPassed','noCriticalOrHighFindings','customerIsolationPassed','handoverManifestVerified','deliveryRecorded']},
 {id:'support',role:'الدعم والمتابعة',deliverable:'استجابة ضمن الاتفاق وتسجيل العيوب والطلبات الجديدة',required:['supportPolicyRecorded','supportHandoffRecorded']}
].map(s=>Object.freeze({...s,required:Object.freeze(s.required)})));
export function evaluateStage(stage,evidence={}){
 const index=stages.findIndex(s=>s.id===stage);
 if(index<0)throw new Error('Unknown stage');
 const missing=stages[index].required.filter(key=>!Object.hasOwn(evidence,key)||evidence[key]!==true);
 if(missing.length)return {passed:false,stage,missing,next:null};
 return {passed:true,stage,missing:[],next:stages[index+1]?.id??null};
}
