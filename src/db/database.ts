import Dexie, {type Table} from 'dexie';
import type {Achievement,BodyMeasurement,PersonalRecord,ProgressPhoto,ScheduleOverride,TrainingCycle,TrainingPlanVersion,UserSettings,WorkoutSession,XPTransaction} from '../types/schema';
export class AthleteDB extends Dexie {
 settings!:Table<UserSettings,string>;planVersions!:Table<TrainingPlanVersion,string>;cycles!:Table<TrainingCycle,string>;overrides!:Table<ScheduleOverride,string>;sessions!:Table<WorkoutSession,string>;measurements!:Table<BodyMeasurement,string>;photos!:Table<ProgressPhoto,string>;xp!:Table<XPTransaction,string>;achievements!:Table<Achievement,string>;records!:Table<PersonalRecord,string>;
 constructor(name='project-athlete'){super(name);this.version(1).stores({settings:'id',planVersions:'id,version',cycles:'id,startDate',overrides:'id',sessions:'id,&date,plannedDate,status,updatedAt',measurements:'id,date',photos:'id,date',xp:'id,rewardKey,createdAt',achievements:'id',records:'id,key,date'});this.version(2).stores({sessions:'id,&date,plannedDate,status,updatedAt',measurements:'id,date,updatedAt'}).upgrade(async tx=>{await tx.table('settings').toCollection().modify(s=>{s.threePointAttempts??=30;s.threePointTarget??=40;s.overloadPercent??=2.5;});await tx.table('measurements').toCollection().modify(m=>{m.updatedAt??=m.createdAt;});});}
}
export const db=new AthleteDB();
